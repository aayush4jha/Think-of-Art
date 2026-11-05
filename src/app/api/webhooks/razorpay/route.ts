import { NextResponse, type NextRequest } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import type { Json } from "@/types/database"
import { verifyWebhookSignature } from "@/server/integrations/razorpay"
import { confirmCapturedPayment, recordFailedPayment } from "@/server/services/orders"
import { sendEmail } from "@/server/email/send"
import { siteUrl } from "@/server/env"

type PaymentEntity = { id: string; order_id: string; amount: number; status: string; method?: string; error_code?: string; error_description?: string }
type RefundEntity = { id: string; payment_id: string; amount: number; status: string }

/**
 * Razorpay webhooks. Signature is verified over the raw body, each event id is
 * processed at most once, and payment confirmation is idempotent with the
 * checkout callback. Non-2xx responses make Razorpay retry.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text()
  if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature"))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 })
  }
  let body: { event: string; payload: { payment?: { entity: PaymentEntity }; refund?: { entity: RefundEntity }; order?: { entity: { id: string } } } }
  try {
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 })
  }
  const eventId = request.headers.get("x-razorpay-event-id") ?? `${body.event}:${body.payload.payment?.entity.id ?? body.payload.refund?.entity.id ?? ""}`
  const db = createAdminClient()

  const { data: inserted, error: dupErr } = await db
    .from("payment_webhook_events")
    .insert({ provider: "razorpay", event_id: eventId, event_type: body.event, payload: body as unknown as NonNullable<Json> })
    .select("id")
    .maybeSingle()
  if (dupErr) {
    if (dupErr.code === "23505") {
      const { data: prior } = await db.from("payment_webhook_events").select("id, processed_at").eq("provider", "razorpay").eq("event_id", eventId).single()
      if (prior?.processed_at) return NextResponse.json({ status: "duplicate" })
      // Seen but not processed (earlier attempt failed) — process again below
    } else {
      return NextResponse.json({ error: "storage" }, { status: 500 })
    }
  }
  const rowId = inserted?.id

  try {
    await handle(body)
    await db.from("payment_webhook_events").update({ processed_at: new Date().toISOString(), processing_error: null }).eq("provider", "razorpay").eq("event_id", eventId)
    return NextResponse.json({ status: "ok" })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error("[webhook:razorpay]", body.event, message)
    await db.from("payment_webhook_events").update({ processing_error: message.slice(0, 1000) }).eq("provider", "razorpay").eq("event_id", eventId)
    void rowId
    return NextResponse.json({ error: "processing failed" }, { status: 500 })
  }
}

async function handle(body: { event: string; payload: { payment?: { entity: PaymentEntity }; refund?: { entity: RefundEntity } } }) {
  const db = createAdminClient()
  const payment = body.payload.payment?.entity
  switch (body.event) {
    case "payment.captured":
    case "order.paid": {
      if (!payment || payment.status !== "captured") return
      const { data: row } = await db.from("payments").select("order_id").eq("provider_order_id", payment.order_id).maybeSingle()
      if (!row) throw new Error(`no payment row for ${payment.order_id}`)
      await confirmCapturedPayment({ orderId: row.order_id, provider: "razorpay", providerOrderId: payment.order_id, providerPaymentId: payment.id, amountPaise: payment.amount, method: payment.method ?? null, raw: payment as unknown as Json })
      return
    }
    case "payment.failed": {
      if (!payment) return
      const { data: row } = await db.from("payments").select("order_id").eq("provider_order_id", payment.order_id).maybeSingle()
      if (!row) return
      await recordFailedPayment({ orderId: row.order_id, providerOrderId: payment.order_id, providerPaymentId: payment.id, code: payment.error_code, description: payment.error_description, raw: payment as unknown as Json })
      return
    }
    case "refund.processed":
    case "refund.failed": {
      const refund = body.payload.refund?.entity
      if (!refund) return
      const { data: r } = await db.from("refunds").select("id, status, amount_paise, order:orders(id, order_number, email, customer_name, user_id)").eq("provider_refund_id", refund.id).maybeSingle()
      if (!r) return
      if (body.event === "refund.failed") {
        await db.from("refunds").update({ status: "failed", error_description: "Refund failed at the payment gateway" }).eq("id", r.id)
        await db.from("orders").update({ needs_attention: true, attention_reason: "A refund failed at the payment gateway" }).eq("id", r.order!.id)
        return
      }
      const { data: result } = await db.rpc("apply_refund", { p_refund_id: r.id, p_provider_refund_id: refund.id })
      if (result === "processed" && r.order) {
        await sendEmail({ to: r.order.email, template: "refund_completed", data: { orderNumber: r.order.order_number, customerName: r.order.customer_name, amountPaise: r.amount_paise, orderUrl: `${siteUrl}/${r.order.user_id ? "account/" : ""}orders/${r.order.id}` }, related: { type: "order", id: r.order.id } })
      }
      return
    }
    default:
      return
  }
}
