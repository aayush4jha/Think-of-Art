import "server-only"
import { revalidateTag } from "next/cache"
import { createHash, randomBytes, randomUUID } from "node:crypto"
import { createAdminClient } from "@/lib/supabase/admin"
import type { Json } from "@/types/database"
import { PAYMENT_METHOD_LABELS } from "@/lib/constants"
import { formatDate } from "@/lib/format"
import { integrations, siteUrl } from "@/server/env"
import { getSettings } from "@/server/settings"
import { getViewer } from "@/server/auth"
import { TAGS } from "@/server/queries/catalog"
import { UserFacingError, mapDbError } from "@/server/errors"
import { getCartId, loadCartLines, quoteCart } from "@/server/services/cart"
import { sendEmail } from "@/server/email/send"
import { adminEmailRecipients, notifyAdmins } from "@/server/services/notify"
import { track } from "@/server/services/analytics"
import {
  RazorpayError,
  captureRazorpayPayment,
  createRazorpayOrder,
  fetchRazorpayPayment,
  razorpayKeyId,
  verifyPaymentSignature,
} from "@/server/integrations/razorpay"
import { createTestOrderId, testGatewayEnabled, testGatewaySecret } from "@/server/integrations/test-gateway"
import type { CheckoutInput } from "@/lib/validation/checkout"

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex")

export type PaymentInstruction =
  | { kind: "razorpay"; keyId: string; providerOrderId: string; amountPaise: number; name: string; email: string; phone: string; orderNumber: string }
  | { kind: "test"; providerOrderId: string; amountPaise: number; orderNumber: string }
  | { kind: "cod" }

export type PlacedOrder = { orderId: string; orderNumber: string; accessToken: string | null; payment: PaymentInstruction }

export function orderUrl(orderId: string, accessToken?: string | null) {
  return `${siteUrl}/orders/${orderId}${accessToken ? `?token=${accessToken}` : ""}`
}

/** Create an order from the current cart. All amounts are recomputed here. */
export async function placeOrderFromCart(input: CheckoutInput): Promise<PlacedOrder> {
  const db = createAdminClient()
  const viewer = await getViewer()
  const settings = await getSettings()

  if (!viewer && !settings.commerce.guest_checkout_enabled) throw new UserFacingError("Please sign in to check out.")
  if (input.paymentMethod === "razorpay" && !(integrations.razorpay && settings.commerce.razorpay_enabled)) {
    throw new UserFacingError("Online payment is not available right now.")
  }
  if (input.paymentMethod === "test" && !testGatewayEnabled()) throw new UserFacingError("Test payments are disabled.")
  if (input.paymentMethod === "cod" && !settings.commerce.cod_enabled) throw new UserFacingError("Cash on delivery is not available.")

  // Release lapsed reservations first so their stock is purchasable again
  await db.rpc("expire_pending_orders")

  const cartId = await getCartId(false)
  const { lines, couponCode } = await loadCartLines(cartId)
  if (lines.length === 0) throw new UserFacingError("Your cart is empty.")
  const unavailable = lines.filter((l) => !l.available)
  if (unavailable.length) throw new UserFacingError(`Please remove sold or unavailable items from your cart: ${unavailable.map((l) => l.title).join(", ")}`)

  const { quote } = await quoteCart(lines, {
    couponCode,
    deliveryMethod: input.deliveryMethod,
    paymentMethod: input.paymentMethod,
    shippingState: input.shipping.state,
    email: input.email,
  })
  if (quote.couponError) throw new UserFacingError(`${quote.couponError} Remove the coupon to continue.`)
  if (quote.errors.length) throw new UserFacingError(quote.errors[0]!)

  const accessToken = viewer ? null : randomBytes(24).toString("hex")
  const shipping = {
    full_name: input.shipping.fullName,
    phone: input.shipping.phone,
    line1: input.shipping.line1,
    line2: input.shipping.line2 ?? null,
    landmark: input.shipping.landmark ?? null,
    city: input.shipping.city,
    state: input.shipping.state,
    postal_code: input.shipping.postalCode,
    country: "IN",
  }
  const billing = input.billingSameAsShipping || !input.billing
    ? shipping
    : { ...shipping, full_name: input.billing.fullName, phone: input.billing.phone, line1: input.billing.line1, line2: input.billing.line2 ?? null, landmark: null, city: input.billing.city, state: input.billing.state, postal_code: input.billing.postalCode }

  const maxShipDays = Math.max(...lines.map((l) => l.shipsInDays))
  const etaDays = maxShipDays + (input.deliveryMethod === "express" ? settings.shipping.express_days_max : settings.shipping.standard_days_max)
  const eta = new Date(Date.now() + etaDays * 86_400_000).toISOString().slice(0, 10)

  const { data, error } = await db.rpc("place_order", {
    p: {
      user_id: viewer?.id ?? null,
      email: input.email,
      phone: input.phone,
      customer_name: input.fullName,
      shipping_address: shipping,
      billing_address: billing,
      delivery_method: input.deliveryMethod,
      payment_method: input.paymentMethod,
      idempotency_key: input.idempotencyKey,
      access_token_hash: accessToken ? sha256(accessToken) : null,
      customer_note: input.note ?? null,
      gstin: input.gstin ?? null,
      coupon_id: quote.coupon?.id ?? null,
      subtotal_paise: quote.subtotalPaise,
      discount_paise: quote.discountPaise,
      shipping_paise: quote.shippingPaise,
      cod_fee_paise: quote.codFeePaise,
      tax_paise: quote.taxPaise,
      total_paise: quote.totalPaise,
      prices_include_tax: quote.pricesIncludeTax,
      tax_breakdown: quote.taxBreakdown as unknown as Json,
      reservation_minutes: settings.commerce.reservation_minutes,
      estimated_delivery_date: eta,
      items: quote.lines.map((l) => ({
        artwork_id: l.artworkId,
        quantity: l.quantity,
        unit_price_paise: l.unitPricePaise,
        line_subtotal_paise: l.lineSubtotalPaise,
        discount_paise: l.discountPaise,
        tax_paise: l.taxPaise,
        tax_rate_percent: l.taxRatePercent,
      })),
    } as unknown as Json,
  })
  if (error) {
    const msg = mapDbError(error.message)
    if (msg) throw new UserFacingError(msg)
    throw new Error(`place_order failed: ${error.message}`)
  }
  const placed = data as { order_id: string; order_number: string; status: string; duplicate: boolean }

  // A repeated submission returns the original order and its existing payment intent
  if (placed.duplicate) return resumePayment(placed.order_id, accessToken)

  revalidateTag(TAGS.artworkLists, "max")
  for (const l of quote.lines) revalidateTag(TAGS.artwork(l.artworkId), "max")
  if (cartId) {
    await db.from("cart_items").delete().eq("cart_id", cartId)
    await db.from("carts").update({ coupon_code: null }).eq("id", cartId)
  }

  if (input.paymentMethod === "cod") {
    await onOrderConfirmed(placed.order_id, accessToken)
    return { orderId: placed.order_id, orderNumber: placed.order_number, accessToken, payment: { kind: "cod" } }
  }
  const payment = await createPaymentIntent(placed.order_id)
  return { orderId: placed.order_id, orderNumber: placed.order_number, accessToken, payment }
}

/** Create (or reuse) the provider order for a pending order. */
export async function createPaymentIntent(orderId: string): Promise<PaymentInstruction> {
  const db = createAdminClient()
  const { data: order } = await db.from("orders").select("*").eq("id", orderId).single()
  if (!order) throw new UserFacingError("Order not found.")
  if (order.status !== "pending_payment") throw new UserFacingError("This order no longer needs payment.")
  if (order.reservation_expires_at && new Date(order.reservation_expires_at).getTime() < Date.now()) {
    throw new UserFacingError("The reservation for this order has expired. Please place a new order.")
  }

  const { data: existing } = await db
    .from("payments")
    .select("provider_order_id, provider")
    .eq("order_id", orderId)
    .eq("status", "created")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (order.payment_method === "test") {
    const providerOrderId = existing?.provider === "test" && existing.provider_order_id ? existing.provider_order_id : createTestOrderId()
    if (!existing) await db.from("payments").insert({ order_id: orderId, provider: "test", provider_order_id: providerOrderId, amount_paise: order.total_paise, status: "created" })
    return { kind: "test", providerOrderId, amountPaise: order.total_paise, orderNumber: order.order_number }
  }

  let providerOrderId = existing?.provider === "razorpay" ? existing.provider_order_id : null
  if (!providerOrderId) {
    try {
      const rp = await createRazorpayOrder({ amountPaise: order.total_paise, receipt: order.order_number, notes: { order_id: order.id, order_number: order.order_number } })
      providerOrderId = rp.id
    } catch (err) {
      if (err instanceof RazorpayError) throw new UserFacingError("We couldn't reach the payment gateway. Please try again in a moment.")
      throw err
    }
    const { error } = await db.from("payments").insert({ order_id: orderId, provider: "razorpay", provider_order_id: providerOrderId, amount_paise: order.total_paise, status: "created" })
    if (error) throw new Error(`payment insert failed: ${error.message}`)
  }
  return {
    kind: "razorpay",
    keyId: razorpayKeyId(),
    providerOrderId: providerOrderId!,
    amountPaise: order.total_paise,
    name: order.customer_name,
    email: order.email,
    phone: order.phone,
    orderNumber: order.order_number,
  }
}

async function resumePayment(orderId: string, accessToken: string | null): Promise<PlacedOrder> {
  const { data: order } = await createAdminClient().from("orders").select("id, order_number, status, payment_method").eq("id", orderId).single()
  if (!order) throw new UserFacingError("Order not found.")
  const payment: PaymentInstruction = order.status === "pending_payment" && order.payment_method !== "cod" ? await createPaymentIntent(orderId) : { kind: "cod" }
  return { orderId, orderNumber: order.order_number, accessToken, payment }
}

/**
 * Verify a completed payment (checkout handler or webhook) and confirm the
 * order. Never trusts the client: the signature is checked, and for Razorpay
 * the payment is fetched from the API to confirm status and amount.
 */
export async function verifyAndConfirmPayment(input: {
  orderId: string
  providerOrderId: string
  providerPaymentId: string
  signature: string
  provider: "razorpay" | "test"
  accessToken?: string | null
}): Promise<{ status: string }> {
  const db = createAdminClient()
  const { data: pay } = await db.from("payments").select("id, order_id, provider, amount_paise").eq("provider_order_id", input.providerOrderId).maybeSingle()
  if (!pay || pay.order_id !== input.orderId || pay.provider !== input.provider) throw new UserFacingError("Payment could not be matched to this order.")

  let method: string | null = null
  let amount = pay.amount_paise
  let raw: Json | null = null

  if (input.provider === "test") {
    if (!testGatewayEnabled()) throw new UserFacingError("Test payments are disabled.")
    if (!verifyPaymentSignature(testGatewaySecret(), input.providerOrderId, input.providerPaymentId, input.signature)) {
      throw new UserFacingError("Payment verification failed.")
    }
    method = "test"
  } else {
    if (!verifyPaymentSignature(process.env.RAZORPAY_KEY_SECRET!, input.providerOrderId, input.providerPaymentId, input.signature)) {
      throw new UserFacingError("Payment verification failed.")
    }
    let p = await fetchRazorpayPayment(input.providerPaymentId)
    if (p.order_id !== input.providerOrderId) throw new UserFacingError("Payment verification failed.")
    if (p.status === "authorized") p = await captureRazorpayPayment(p.id, p.amount)
    if (p.status !== "captured") throw new UserFacingError("Your payment has not been completed yet.")
    method = p.method
    amount = p.amount
    raw = p as unknown as Json
  }
  return confirmCapturedPayment({ orderId: input.orderId, provider: input.provider, providerOrderId: input.providerOrderId, providerPaymentId: input.providerPaymentId, amountPaise: amount, method, raw })
}

/** Idempotent: safe to call from both the checkout callback and the webhook. */
export async function confirmCapturedPayment(p: { orderId: string; provider: "razorpay" | "test"; providerOrderId: string; providerPaymentId: string; amountPaise: number; method: string | null; raw: Json | null }) {
  const { data, error } = await createAdminClient().rpc("confirm_order_payment", {
    p_order_id: p.orderId,
    p_provider: p.provider,
    p_provider_order_id: p.providerOrderId,
    p_provider_payment_id: p.providerPaymentId,
    p_amount_paise: p.amountPaise,
    p_method: p.method ?? undefined,
    p_raw: p.raw ?? undefined,
  })
  if (error) throw new Error(`confirm_order_payment failed: ${error.message}`)
  const status = data as string
  if (status === "confirmed" || status === "confirmed_late") await onOrderConfirmed(p.orderId, null)
  if (status === "needs_refund") {
    await notifyAdmins({ title: "Payment received for a closed order — refund required", link: `/admin/orders/${p.orderId}`, type: "order_attention" })
  }
  return { status }
}

export async function recordFailedPayment(p: { orderId: string; providerOrderId: string; providerPaymentId?: string | null; code?: string | null; description?: string | null; raw?: Json | null }) {
  const db = createAdminClient()
  const { error: rpcError } = await db.rpc("record_payment_failure", {
    p_order_id: p.orderId,
    p_provider_order_id: p.providerOrderId,
    p_provider_payment_id: (p.providerPaymentId ?? null) as string,
    p_error_code: p.code ?? "PAYMENT_FAILED",
    p_error_description: p.description ?? "Payment failed",
    p_raw: p.raw ?? undefined,
  })
  if (rpcError) console.error("[payments] record_payment_failure failed", rpcError.message)
  const { data: order } = await db.from("orders").select("id, order_number, email, customer_name, reservation_expires_at, user_id").eq("id", p.orderId).single()
  if (order?.reservation_expires_at) {
    await sendEmail({
      to: order.email,
      template: "payment_failed",
      data: {
        orderNumber: order.order_number,
        customerName: order.customer_name,
        retryUrl: `${siteUrl}/orders/${order.id}`,
        expiresAt: new Date(order.reservation_expires_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }),
      },
      related: { type: "order", id: order.id },
    })
  }
}

/** Side effects after an order becomes confirmed (paid, or COD accepted). */
async function onOrderConfirmed(orderId: string, accessToken: string | null) {
  const db = createAdminClient()
  const settings = await getSettings()
  const { data: order } = await db
    .from("orders")
    .select("*, order_items(title, quantity, unit_price_paise, image_url, artwork_id)")
    .eq("id", orderId)
    .single()
  if (!order) return

  const url = order.user_id ? `${siteUrl}/account/orders/${order.id}` : orderUrl(order.id, accessToken)
  const ship = order.shipping_address as Record<string, string>
  await sendEmail({
    to: order.email,
    template: "order_confirmation",
    data: {
      paid: order.payment_status === "paid",
      orderNumber: order.order_number,
      customerName: order.customer_name,
      orderUrl: url,
      items: order.order_items.map((i) => ({ title: i.title, quantity: i.quantity, unitPricePaise: i.unit_price_paise, imageUrl: i.image_url })),
      subtotalPaise: order.subtotal_paise,
      discountPaise: order.discount_paise,
      shippingPaise: order.shipping_paise,
      codFeePaise: order.cod_fee_paise,
      taxPaise: order.tax_paise,
      totalPaise: order.total_paise,
      pricesIncludeTax: order.prices_include_tax,
      paymentMethodLabel: PAYMENT_METHOD_LABELS[order.payment_method],
      shippingAddress: [ship.line1, ship.city, ship.state, ship.postal_code].filter(Boolean).join(", "),
      estimatedDelivery: order.estimated_delivery_date ? formatDate(order.estimated_delivery_date) : null,
    },
    related: { type: "order", id: order.id },
  })

  if (settings.notifications.admin_new_order) {
    await sendEmail({
      to: await adminEmailRecipients(),
      template: "admin_new_order",
      data: {
        orderNumber: order.order_number,
        totalPaise: order.total_paise,
        customerName: order.customer_name,
        itemCount: order.order_items.reduce((s, i) => s + i.quantity, 0),
        adminUrl: `${siteUrl}/admin/orders/${order.id}`,
        paymentMethodLabel: PAYMENT_METHOD_LABELS[order.payment_method],
      },
      related: { type: "order", id: order.id },
    })
  }
  await notifyAdmins({ title: `New order ${order.order_number}`, body: `${order.customer_name} · ${order.order_items.length} item(s)`, link: `/admin/orders/${order.id}`, type: "new_order" })
  await track("purchase", { userId: order.user_id, orderId: order.id })

  // Low-stock alert for editions
  const ids = order.order_items.map((i) => i.artwork_id).filter((x): x is string => Boolean(x))
  if (ids.length && settings.notifications.admin_low_stock) {
    const { data: low } = await db.from("artworks").select("title, stock_quantity, low_stock_threshold, edition_type").in("id", ids)
    const alerts = (low ?? []).filter((a) => a.edition_type !== "original" && a.stock_quantity <= a.low_stock_threshold)
    if (alerts.length) {
      await sendEmail({ to: await adminEmailRecipients(), template: "admin_low_stock", data: { items: alerts.map((a) => ({ title: a.title, stock: a.stock_quantity })), adminUrl: `${siteUrl}/admin/artworks?stock=low` } })
      await notifyAdmins({ title: `Low stock: ${alerts.map((a) => a.title).join(", ")}`, link: "/admin/artworks?stock=low", type: "low_stock" })
    }
  }
  revalidateTag(TAGS.artworkLists, "max")
  for (const id of ids) revalidateTag(TAGS.artwork(id), "max")
}

/** Guest order access: token from the confirmation email/URL. */
export async function canAccessOrder(orderId: string, token?: string | null) {
  const db = createAdminClient()
  const { data: order } = await db.from("orders").select("id, user_id, access_token_hash").eq("id", orderId).maybeSingle()
  if (!order) return false
  const viewer = await getViewer()
  if (viewer && (order.user_id === viewer.id || viewer.isStaff)) return true
  return Boolean(token && order.access_token_hash && /^[a-f0-9]{48}$/.test(token) && sha256(token) === order.access_token_hash)
}

export function newIdempotencyKey() {
  return randomUUID()
}
