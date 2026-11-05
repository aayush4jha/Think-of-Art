"use server"

import { revalidateTag } from "next/cache"
import { randomBytes } from "node:crypto"
import { z } from "zod"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { assertStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { sendEmail } from "@/server/email/send"
import { integrations, siteUrl } from "@/server/env"
import { mapDbError, toActionError, UserFacingError } from "@/server/errors"
import { TAGS } from "@/server/queries/catalog"
import { createRazorpayRefund, RazorpayError } from "@/server/integrations/razorpay"
import { assignAwb, createShiprocketOrder, ShiprocketError, shiprocketTrackingUrl, trackAwb } from "@/server/integrations/shiprocket"
import type { Database, Json } from "@/types/database"
import { NEXT_STATUSES } from "@/components/admin/sales/order-rules"

type OrderStatus = Database["public"]["Enums"]["order_status"]
const uuid = z.string().uuid()

async function loadOrder(orderId: string) {
  const { data } = await createAdminClient().from("orders").select("*").eq("id", orderId).maybeSingle()
  if (!data) throw new UserFacingError("Order not found.")
  return data
}

function customerOrderUrl(o: { id: string; user_id: string | null; order_number: string }) {
  return o.user_id ? `${siteUrl}/account/orders/${o.id}` : `${siteUrl}/track-order?order=${encodeURIComponent(o.order_number)}`
}

function revalidateOrderArtworks(artworkIds: (string | null)[]) {
  revalidateTag(TAGS.artworkLists, "max")
  for (const id of artworkIds) if (id) revalidateTag(TAGS.artwork(id), "max")
}

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------
const statusSchema = z.object({
  status: z.enum(["processing", "packed", "shipped", "out_for_delivery", "delivered", "returned"]),
  note: z.string().trim().max(500).optional(),
  notify: z.boolean(),
})

export async function advanceOrderStatus(orderId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = statusSchema.safeParse({ status: fd.get("status"), note: fd.get("note") || undefined, notify: fd.get("notify") === "on" })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const id = uuid.parse(orderId)
    const order = await loadOrder(id)
    const { error } = await createAdminClient().rpc("update_order_status", {
      p_order_id: id,
      p_status: parsed.data.status,
      p_note: parsed.data.note ?? defaultNote(parsed.data.status),
      p_actor: viewer.id,
      p_customer_visible: true,
    })
    if (error) return fail(mapDbError(error.message) ?? "Could not update the status.")

    let emailed = ""
    if (parsed.data.notify && (parsed.data.status === "shipped" || parsed.data.status === "delivered")) {
      const res = await notifyCustomerOfStatus(id, parsed.data.status)
      emailed = res === "sent" ? " Customer emailed." : res === "skipped" ? " (Email not sent: no email provider configured.)" : " (Email failed — see email log.)"
    }
    await audit(viewer, "order.status", "order", id, `${order.order_number}: ${order.status} → ${parsed.data.status}`)
    return ok(undefined, `Order marked ${parsed.data.status.replace(/_/g, " ")}.${emailed}`)
  } catch (err) {
    return toActionError(err)
  }
}

function defaultNote(s: OrderStatus) {
  return ({
    processing: "We are preparing your artwork",
    packed: "Packed with protective materials and insured",
    shipped: "Your artwork is on its way",
    out_for_delivery: "Out for delivery today",
    delivered: "Delivered — enjoy your artwork",
    returned: "Return received",
  } as Partial<Record<OrderStatus, string>>)[s] ?? ""
}

async function notifyCustomerOfStatus(orderId: string, status: "shipped" | "delivered") {
  const db = createAdminClient()
  const { data: o } = await db.from("orders").select("id, user_id, order_number, email, customer_name, shipments(courier_name, tracking_number, tracking_url, created_at)").eq("id", orderId).single()
  if (!o) return "failed"
  const latest = [...o.shipments].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  const res =
    status === "shipped"
      ? await sendEmail({ to: o.email, template: "order_shipped", data: { orderNumber: o.order_number, customerName: o.customer_name, orderUrl: customerOrderUrl(o), courier: latest?.courier_name, trackingNumber: latest?.tracking_number, trackingUrl: latest?.tracking_url }, related: { type: "order", id: o.id } })
      : await sendEmail({ to: o.email, template: "order_delivered", data: { orderNumber: o.order_number, customerName: o.customer_name, orderUrl: customerOrderUrl(o), reviewUrl: `${siteUrl}/account/reviews` }, related: { type: "order", id: o.id } })
  return res.status
}

// ---------------------------------------------------------------------------
// Cancel
// ---------------------------------------------------------------------------
export async function cancelOrderAsStaff(orderId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = z.object({ reason: z.string().trim().min(3, "Give a reason").max(300), notify: z.boolean() }).safeParse({ reason: fd.get("reason"), notify: fd.get("notify") === "on" })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const id = uuid.parse(orderId)
    const order = await loadOrder(id)
    const db = createAdminClient()
    const { error } = await db.rpc("cancel_order", { p_order_id: id, p_reason: parsed.data.reason, p_actor: viewer.id, p_by_customer: false })
    if (error) return fail(mapDbError(error.message) ?? "Could not cancel the order.")
    const { data: items } = await db.from("order_items").select("artwork_id").eq("order_id", id)
    revalidateOrderArtworks((items ?? []).map((i) => i.artwork_id))

    let emailed = ""
    if (parsed.data.notify) {
      const res = await sendEmail({
        to: order.email,
        template: "order_cancelled",
        data: { orderNumber: order.order_number, customerName: order.customer_name, orderUrl: customerOrderUrl(order), reason: parsed.data.reason, refundExpected: order.payment_status === "paid" || order.payment_status === "partially_refunded" },
        related: { type: "order", id },
      })
      emailed = res.status === "sent" ? " Customer emailed." : res.status === "skipped" ? " (Email not sent: no provider configured.)" : " (Email failed.)"
    }
    await audit(viewer, "order.cancel", "order", id, `${order.order_number}: ${parsed.data.reason}`)
    const refundNote = order.payment_status === "paid" ? " Stock restored — issue the refund next." : " Stock restored."
    return ok(undefined, `Order cancelled.${refundNote}${emailed}`)
  } catch (err) {
    return toActionError(err)
  }
}

// ---------------------------------------------------------------------------
// Refunds
// ---------------------------------------------------------------------------
const refundSchema = z.object({
  amountRupees: z.union([z.literal(""), z.coerce.number().positive("Enter a positive amount")]).optional(),
  reason: z.string().trim().min(3, "Give a reason").max(300),
  reference: z.string().trim().max(80).optional(),
  confirmManual: z.boolean(),
})

export async function issueRefund(orderId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = refundSchema.safeParse({
    amountRupees: fd.get("amountRupees") ?? "",
    reason: fd.get("reason"),
    reference: fd.get("reference") || undefined,
    confirmManual: fd.get("confirmManual") === "on",
  })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const id = uuid.parse(orderId)
    const db = createAdminClient()
    const order = await loadOrder(id)
    if (!["paid", "partially_refunded"].includes(order.payment_status)) return fail("Only paid orders can be refunded.")

    // Refundable amount is computed here, never taken from the client
    const { data: refunds } = await db.from("refunds").select("amount_paise, status").eq("order_id", id)
    const pending = (refunds ?? []).filter((r) => r.status === "pending").reduce((s, r) => s + r.amount_paise, 0)
    const refundable = order.total_paise - order.refunded_paise - pending
    if (refundable <= 0) return fail(pending > 0 ? "A refund for the remaining amount is already pending." : "This order has been fully refunded.")
    const amount = typeof parsed.data.amountRupees === "number" ? Math.round(parsed.data.amountRupees * 100) : refundable
    if (amount > refundable) return fail(`You can refund at most ₹${(refundable / 100).toFixed(2)}.`, { amountRupees: ["Too high"] })

    const { data: payment } = await db
      .from("payments")
      .select("id, provider, provider_payment_id, status")
      .eq("order_id", id)
      .in("status", ["captured", "refunded"])
      .order("captured_at", { ascending: false })
      .limit(1)
      .maybeSingle()
    if (!payment) return fail("No captured payment found for this order.")

    if (payment.provider === "cod" && (!parsed.data.confirmManual || !parsed.data.reference)) {
      return fail("For cash-on-delivery orders, send the money by bank transfer first, then enter the transfer reference and confirm.", { reference: ["Required"] })
    }

    const { data: refund, error } = await db
      .from("refunds")
      .insert({ order_id: id, payment_id: payment.id, amount_paise: amount, reason: parsed.data.reason, status: "pending", initiated_by: viewer.id })
      .select("id")
      .single()
    if (error) throw error

    let outcome: "processed" | "pending"
    let label: string
    if (payment.provider === "razorpay") {
      if (!integrations.razorpay || !payment.provider_payment_id) return fail("Razorpay is not configured, so this refund cannot be sent.")
      try {
        const rp = await createRazorpayRefund(payment.provider_payment_id, amount, { order_id: id, refund_id: refund.id })
        await db.from("refunds").update({ provider_refund_id: rp.id }).eq("id", refund.id)
        if (rp.status === "processed") {
          await db.rpc("apply_refund", { p_refund_id: refund.id, p_provider_refund_id: rp.id })
          outcome = "processed"
        } else if (rp.status === "failed") {
          await db.from("refunds").update({ status: "failed", error_description: "Razorpay reported the refund as failed" }).eq("id", refund.id)
          return fail("Razorpay reported this refund as failed. No money was refunded.")
        } else {
          outcome = "pending"
        }
        label = outcome === "processed" ? "Refund processed by Razorpay." : "Refund accepted by Razorpay and pending — it will be marked processed when Razorpay confirms (webhook)."
      } catch (err) {
        const msg = err instanceof RazorpayError ? err.message : "Could not reach Razorpay"
        await db.from("refunds").update({ status: "failed", error_description: msg }).eq("id", refund.id)
        return fail(`Refund failed: ${msg}. No money was refunded.`)
      }
    } else if (payment.provider === "test") {
      await db.rpc("apply_refund", { p_refund_id: refund.id, p_provider_refund_id: `test_refund_${randomBytes(8).toString("hex")}` })
      outcome = "processed"
      label = "Simulated refund recorded (test payment — no money moved)."
    } else {
      await db.rpc("apply_refund", { p_refund_id: refund.id, p_provider_refund_id: `manual:${parsed.data.reference}` })
      outcome = "processed"
      label = `Manual refund recorded with reference ${parsed.data.reference}.`
    }

    const res = await sendEmail({
      to: order.email,
      template: outcome === "processed" ? "refund_completed" : "refund_initiated",
      data: { orderNumber: order.order_number, customerName: order.customer_name, amountPaise: amount, orderUrl: customerOrderUrl(order) },
      related: { type: "refund", id: refund.id },
    })
    await audit(viewer, "order.refund", "order", id, `${order.order_number}: ₹${(amount / 100).toFixed(2)} via ${payment.provider} (${outcome})`, { refund_id: refund.id, reason: parsed.data.reason })
    return ok(undefined, `${label}${res.status === "skipped" ? " Customer email skipped (no provider)." : res.status === "failed" ? " Customer email failed." : ""}`)
  } catch (err) {
    return toActionError(err, "Could not issue the refund.")
  }
}

// ---------------------------------------------------------------------------
// Shipments
// ---------------------------------------------------------------------------
const shipmentSchema = z.object({
  courierName: z.string().trim().min(2, "Enter the courier").max(80),
  trackingNumber: z.string().trim().min(3, "Enter the tracking number").max(60),
  trackingUrl: z.string().trim().url("Enter a full URL").max(400).optional().or(z.literal("")),
  estimatedDelivery: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  markShipped: z.boolean(),
  notify: z.boolean(),
})

export async function addManualShipment(orderId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = shipmentSchema.safeParse({
    courierName: fd.get("courierName"),
    trackingNumber: fd.get("trackingNumber"),
    trackingUrl: fd.get("trackingUrl") ?? "",
    estimatedDelivery: fd.get("estimatedDelivery") ?? "",
    markShipped: fd.get("markShipped") === "on",
    notify: fd.get("notify") === "on",
  })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const id = uuid.parse(orderId)
    const order = await loadOrder(id)
    if (["cancelled", "expired", "payment_failed", "pending_payment"].includes(order.status)) return fail("This order can't be shipped.")
    const now = new Date().toISOString()
    const supabase = await createClient()
    const { error } = await supabase.from("shipments").insert({
      order_id: id,
      provider: "manual",
      courier_name: parsed.data.courierName,
      tracking_number: parsed.data.trackingNumber,
      tracking_url: parsed.data.trackingUrl || null,
      estimated_delivery_date: parsed.data.estimatedDelivery || null,
      status: "in_transit",
      shipped_at: now,
      events: [{ at: now, status: "Shipped", location: null, description: `Handed to ${parsed.data.courierName}` }] as unknown as NonNullable<Json>,
    })
    if (error) throw error
    if (parsed.data.estimatedDelivery) await createAdminClient().from("orders").update({ estimated_delivery_date: parsed.data.estimatedDelivery }).eq("id", id)

    let msg = "Shipment added."
    if (parsed.data.markShipped && (NEXT_STATUSES[order.status] ?? []).includes("shipped")) {
      const { error: stErr } = await createAdminClient().rpc("update_order_status", { p_order_id: id, p_status: "shipped", p_note: `Shipped with ${parsed.data.courierName} · ${parsed.data.trackingNumber}`, p_actor: viewer.id, p_customer_visible: true })
      if (stErr) return fail(mapDbError(stErr.message) ?? "Shipment saved, but the status could not be updated.")
      msg += " Order marked shipped."
      if (parsed.data.notify) {
        const r = await notifyCustomerOfStatus(id, "shipped")
        msg += r === "sent" ? " Customer emailed." : r === "skipped" ? " (Email skipped: no provider.)" : " (Email failed.)"
      }
    }
    await audit(viewer, "order.shipment.add", "order", id, `${order.order_number}: ${parsed.data.courierName} ${parsed.data.trackingNumber}`)
    return ok(undefined, msg)
  } catch (err) {
    return toActionError(err)
  }
}

export async function createShiprocketShipment(orderId: string): Promise<ActionResult> {
  try {
    const viewer = await assertStaff()
    if (!integrations.shiprocket) return fail("Shiprocket is not configured.")
    const id = uuid.parse(orderId)
    const db = createAdminClient()
    const order = await loadOrder(id)
    if (!["confirmed", "processing", "packed"].includes(order.status)) return fail("Only confirmed, processing or packed orders can be booked with Shiprocket.")
    const { data: existing } = await db.from("shipments").select("id").eq("order_id", id).eq("provider", "shiprocket").maybeSingle()
    if (existing) return fail("A Shiprocket shipment already exists for this order.")
    const { data: items } = await db.from("order_items").select("title, quantity, unit_price_paise, artwork:artworks(sku, width_cm, height_cm, depth_cm, weight_kg)").eq("order_id", id)
    const ship = order.shipping_address as Record<string, string>
    const dims = (items ?? []).reduce(
      (acc, i) => ({
        l: Math.max(acc.l, Number(i.artwork?.width_cm ?? 30) + 10),
        b: Math.max(acc.b, Number(i.artwork?.depth_cm ?? 5) + 10),
        h: Math.max(acc.h, Number(i.artwork?.height_cm ?? 30) + 10),
        w: acc.w + Number(i.artwork?.weight_kg ?? 2) * i.quantity,
      }),
      { l: 0, b: 0, h: 0, w: 0 }
    )
    const created = await createShiprocketOrder({
      orderNumber: order.order_number,
      orderDate: new Date(order.placed_at).toISOString().slice(0, 16).replace("T", " "),
      customer: { name: ship.full_name ?? order.customer_name, email: order.email, phone: ship.phone ?? order.phone, line1: ship.line1 ?? "", line2: ship.line2 ?? undefined, city: ship.city ?? "", state: ship.state ?? "", pincode: ship.postal_code ?? "" },
      items: (items ?? []).map((i, k) => ({ name: i.title, sku: i.artwork?.sku ?? `${order.order_number}-${k + 1}`, units: i.quantity, sellingPrice: i.unit_price_paise / 100 })),
      paymentMethod: order.payment_method === "cod" ? "COD" : "Prepaid",
      subTotal: order.total_paise / 100,
      dimensions: { lengthCm: Math.round(dims.l), breadthCm: Math.round(dims.b), heightCm: Math.round(dims.h), weightKg: Math.max(0.5, Math.round(dims.w * 10) / 10) },
    })
    let awb: string | null = created.awb_code ?? null
    let courier: string | null = created.courier_name ?? null
    if (!awb && created.shipment_id) {
      const a = await assignAwb(created.shipment_id)
      awb = a.response?.data?.awb_code ?? null
      courier = a.response?.data?.courier_name ?? courier
    }
    await db.from("shipments").insert({
      order_id: id,
      provider: "shiprocket",
      provider_order_id: String(created.order_id),
      provider_shipment_id: String(created.shipment_id),
      courier_name: courier,
      tracking_number: awb,
      tracking_url: awb ? shiprocketTrackingUrl(awb) : null,
      status: awb ? "created" : "pending",
    })
    await audit(viewer, "order.shipment.shiprocket", "order", id, `${order.order_number}: Shiprocket order ${created.order_id}${awb ? ` AWB ${awb}` : " (AWB pending)"}`)
    return ok(undefined, awb ? `Booked with Shiprocket · ${courier ?? "courier"} AWB ${awb}.` : "Order created in Shiprocket; an AWB has not been assigned yet — assign it in Shiprocket, then sync.")
  } catch (err) {
    if (err instanceof ShiprocketError) return fail(`Shiprocket: ${err.message}`)
    return toActionError(err)
  }
}

const SR_STATUS: Record<string, Database["public"]["Enums"]["shipment_status"]> = {
  "PICKED UP": "picked_up", "IN TRANSIT": "in_transit", "OUT FOR DELIVERY": "out_for_delivery", DELIVERED: "delivered", "RTO DELIVERED": "returned", CANCELED: "cancelled", CANCELLED: "cancelled",
}

export async function syncShipmentTracking(shipmentId: string): Promise<ActionResult> {
  try {
    const viewer = await assertStaff()
    if (!integrations.shiprocket) return fail("Shiprocket is not configured.")
    const db = createAdminClient()
    const { data: s } = await db.from("shipments").select("id, order_id, tracking_number, provider").eq("id", uuid.parse(shipmentId)).single()
    if (!s || s.provider !== "shiprocket" || !s.tracking_number) return fail("This shipment has no Shiprocket AWB to track.")
    const t = await trackAwb(s.tracking_number)
    const acts = t.tracking_data?.shipment_track_activities ?? []
    const events = acts.map((a) => ({ at: new Date(a.date).toISOString(), status: a["sr-status-label"] ?? a.activity, location: a.location, description: a.activity })).reverse()
    const label = (acts[0]?.["sr-status-label"] ?? "").toUpperCase()
    const status = SR_STATUS[label]
    await db.from("shipments").update({
      events: events as unknown as NonNullable<Json>,
      last_synced_at: new Date().toISOString(),
      ...(status ? { status } : {}),
      ...(status === "delivered" ? { delivered_at: new Date().toISOString() } : {}),
      ...(t.tracking_data?.track_url ? { tracking_url: t.tracking_data.track_url } : {}),
    }).eq("id", s.id)
    await audit(viewer, "order.shipment.sync", "order", s.order_id, `Synced ${events.length} tracking events`)
    return ok(undefined, `Synced ${events.length} tracking events${status ? ` · ${status.replace(/_/g, " ")}` : ""}. Update the order status to match if needed.`)
  } catch (err) {
    if (err instanceof ShiprocketError) return fail(`Shiprocket: ${err.message}`)
    return toActionError(err)
  }
}

// ---------------------------------------------------------------------------
// Notes & flags
// ---------------------------------------------------------------------------
export async function addOrderNote(orderId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = z.string().trim().min(1, "Write a note").max(5000).safeParse(fd.get("body"))
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { error } = await supabase.from("order_notes").insert({ order_id: uuid.parse(orderId), author_id: viewer.id, body: parsed.data })
    if (error) throw error
    await audit(viewer, "order.note", "order", orderId, parsed.data.slice(0, 120))
    return ok(undefined, "Note added")
  } catch (err) {
    return toActionError(err)
  }
}

export async function clearOrderAttention(orderId: string): Promise<ActionResult> {
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { data: o } = await supabase.from("orders").select("order_number, attention_reason").eq("id", uuid.parse(orderId)).single()
    const { error } = await supabase.from("orders").update({ needs_attention: false, attention_reason: null }).eq("id", orderId)
    if (error) throw error
    await audit(viewer, "order.attention.clear", "order", orderId, `${o?.order_number}: ${o?.attention_reason ?? ""}`)
    return ok(undefined, "Flag cleared")
  } catch (err) {
    return toActionError(err)
  }
}
