import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import type { Database, Json } from "@/types/database"
import { sendEmail } from "@/server/email/send"
import { siteUrl } from "@/server/env"

type ShipStatus = Database["public"]["Enums"]["shipment_status"]

/** Map a courier status label to our shipment and order statuses. */
export function mapCourierStatus(label: string): { shipment: ShipStatus; order: "shipped" | "out_for_delivery" | "delivered" | "returned" | null } {
  const s = label.toLowerCase()
  if (s.includes("rto") || s.includes("return")) return { shipment: "returned", order: "returned" }
  if (s.includes("delivered")) return { shipment: "delivered", order: "delivered" }
  if (s.includes("out for delivery")) return { shipment: "out_for_delivery", order: "out_for_delivery" }
  if (s.includes("picked") || s.includes("pickup")) return { shipment: "picked_up", order: "shipped" }
  if (s.includes("cancel")) return { shipment: "cancelled", order: null }
  return { shipment: "in_transit", order: "shipped" }
}

/** Apply a tracking update to a shipment and advance the order (forward-only; repeats are no-ops). */
export async function applyTrackingUpdate(shipmentId: string, update: { statusLabel: string; events: { at: string; status: string; location?: string }[]; trackingUrl?: string | null; eta?: string | null }) {
  const db = createAdminClient()
  const { data: s } = await db.from("shipments").select("id, order_id, status, tracking_number, tracking_url, courier_name").eq("id", shipmentId).single()
  if (!s) return
  const mapped = mapCourierStatus(update.statusLabel)
  await db.from("shipments").update({
    status: mapped.shipment,
    events: update.events as unknown as NonNullable<Json>,
    tracking_url: update.trackingUrl ?? s.tracking_url,
    estimated_delivery_date: update.eta ?? undefined,
    delivered_at: mapped.shipment === "delivered" ? new Date().toISOString() : undefined,
    last_synced_at: new Date().toISOString(),
  }).eq("id", s.id)

  if (!mapped.order || mapped.order === "shipped") return
  const { error } = await db.rpc("update_order_status", { p_order_id: s.order_id, p_status: mapped.order, p_note: update.statusLabel, p_actor: null as unknown as string })
  if (error) return // transition not allowed (already applied) — ignore
  if (mapped.order === "delivered") {
    const { data: o } = await db.from("orders").select("id, order_number, email, customer_name, user_id").eq("id", s.order_id).single()
    if (o) await sendEmail({ to: o.email, template: "order_delivered", data: { orderNumber: o.order_number, customerName: o.customer_name, orderUrl: `${siteUrl}/${o.user_id ? "account/" : ""}orders/${o.id}`, reviewUrl: `${siteUrl}/account/reviews` }, related: { type: "order", id: o.id } })
  }
}
