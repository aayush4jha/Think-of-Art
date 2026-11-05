"use server"

import { z } from "zod"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { checkoutSchema } from "@/lib/validation/checkout"
import { getViewer } from "@/server/auth"
import { getCartId, loadCartLines, quoteCart } from "@/server/services/cart"
import { canAccessOrder, createPaymentIntent, placeOrderFromCart, recordFailedPayment, verifyAndConfirmPayment, type PlacedOrder, type PaymentInstruction } from "@/server/services/orders"
import { signTestPayment, testGatewayEnabled } from "@/server/integrations/test-gateway"
import { rateLimit } from "@/server/services/rate-limit"
import { toActionError } from "@/server/errors"
import type { Quote } from "@/lib/pricing"

export async function getCheckoutQuote(opts: { state?: string | null; deliveryMethod: "standard" | "express"; paymentMethod?: "razorpay" | "cod" | "test"; email?: string | null }): Promise<ActionResult<Quote>> {
  try {
    const parsed = z.object({ state: z.string().max(60).nullish(), deliveryMethod: z.enum(["standard", "express"]), paymentMethod: z.enum(["razorpay", "cod", "test"]).optional(), email: z.string().email().nullish().catch(null) }).parse(opts)
    const { lines, couponCode } = await loadCartLines(await getCartId(false))
    const { quote } = await quoteCart(lines, { couponCode, deliveryMethod: parsed.deliveryMethod, paymentMethod: parsed.paymentMethod, shippingState: parsed.state, email: parsed.email })
    return ok(quote)
  } catch (err) {
    return toActionError(err)
  }
}

export async function placeOrder(payload: unknown): Promise<ActionResult<PlacedOrder>> {
  const parsed = checkoutSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    await rateLimit("checkout:place", 10, 600)
    const order = await placeOrderFromCart(parsed.data)
    const viewer = await getViewer()
    if (viewer && parsed.data.saveAddress) {
      const s = parsed.data.shipping
      const supabase = await createClient()
      const { count } = await supabase.from("addresses").select("id", { count: "exact", head: true }).eq("user_id", viewer.id)
      await supabase.from("addresses").insert({
        user_id: viewer.id, full_name: s.fullName, phone: s.phone, line1: s.line1, line2: s.line2 ?? null, landmark: s.landmark ?? null,
        city: s.city, state: s.state, postal_code: s.postalCode, label: "Home", is_default: (count ?? 0) === 0,
      })
    }
    return ok(order)
  } catch (err) {
    return toActionError(err, "We couldn't place your order. Please try again.")
  }
}

const verifySchema = z.object({
  orderId: z.string().uuid(),
  providerOrderId: z.string().min(5).max(80),
  providerPaymentId: z.string().min(5).max(80),
  signature: z.string().regex(/^[a-f0-9]{64}$/i),
  provider: z.enum(["razorpay", "test"]),
  accessToken: z.string().max(100).nullish(),
})

export async function verifyPayment(payload: unknown): Promise<ActionResult<{ status: string }>> {
  const parsed = verifySchema.safeParse(payload)
  if (!parsed.success) return fail("Invalid payment response.")
  try {
    await rateLimit("checkout:verify", 30, 600)
    if (!(await canAccessOrder(parsed.data.orderId, parsed.data.accessToken))) return fail("Order not found.")
    return ok(await verifyAndConfirmPayment(parsed.data))
  } catch (err) {
    return toActionError(err, "We couldn't verify your payment. If money was deducted it will be confirmed automatically or refunded.")
  }
}

/** Test gateway only: simulate the customer completing or failing payment. */
export async function simulateTestPayment(payload: { orderId: string; providerOrderId: string; outcome: "success" | "failure"; accessToken?: string | null }): Promise<ActionResult<{ status: string }>> {
  if (!testGatewayEnabled()) return fail("Test payments are disabled.")
  const p = z.object({ orderId: z.string().uuid(), providerOrderId: z.string().startsWith("test_order_"), outcome: z.enum(["success", "failure"]), accessToken: z.string().nullish() }).safeParse(payload)
  if (!p.success) return fail("Invalid request.")
  try {
    if (!(await canAccessOrder(p.data.orderId, p.data.accessToken))) return fail("Order not found.")
    if (p.data.outcome === "failure") {
      await recordFailedPayment({ orderId: p.data.orderId, providerOrderId: p.data.providerOrderId, code: "TEST_DECLINED", description: "Simulated failure (test mode)" })
      return ok({ status: "failed" })
    }
    const { paymentId, signature } = signTestPayment(p.data.providerOrderId)
    return ok(await verifyAndConfirmPayment({ orderId: p.data.orderId, providerOrderId: p.data.providerOrderId, providerPaymentId: paymentId, signature, provider: "test" }))
  } catch (err) {
    return toActionError(err)
  }
}

/** Customer closed the Razorpay modal or the payment failed in the browser. */
export async function reportPaymentFailure(payload: { orderId: string; providerOrderId: string; paymentId?: string; code?: string; description?: string; accessToken?: string | null }): Promise<ActionResult> {
  const p = z.object({ orderId: z.string().uuid(), providerOrderId: z.string().min(5).max(80), paymentId: z.string().max(80).optional(), code: z.string().max(80).optional(), description: z.string().max(300).optional(), accessToken: z.string().nullish() }).safeParse(payload)
  if (!p.success) return fail("Invalid request.")
  if (!(await canAccessOrder(p.data.orderId, p.data.accessToken))) return fail("Order not found.")
  // Only record a failure when Razorpay reported one; a dismissed modal leaves the order pending
  if (p.data.paymentId) {
    await recordFailedPayment({ orderId: p.data.orderId, providerOrderId: p.data.providerOrderId, providerPaymentId: p.data.paymentId, code: p.data.code, description: p.data.description })
  }
  return ok(undefined)
}

/** Retry payment for a pending order from the order page. */
export async function retryPayment(orderId: string, accessToken?: string | null): Promise<ActionResult<PaymentInstruction>> {
  try {
    if (!z.string().uuid().safeParse(orderId).success || !(await canAccessOrder(orderId, accessToken))) return fail("Order not found.")
    await createAdminClient().rpc("expire_pending_orders")
    return ok(await createPaymentIntent(orderId))
  } catch (err) {
    return toActionError(err)
  }
}
