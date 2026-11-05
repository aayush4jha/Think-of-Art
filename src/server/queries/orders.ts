import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"

/** Full order for display. Callers must authorise access first (canAccessOrder / RLS). */
export async function getOrderDetail(orderId: string) {
  const { data } = await createAdminClient()
    .from("orders")
    .select(
      `*, order_items(id, artwork_id, title, image_url, edition_type, unit_price_paise, quantity, line_subtotal_paise, discount_paise, tax_paise),
       order_status_history(id, status, note, created_at, is_customer_visible),
       shipments(id, courier_name, tracking_number, tracking_url, status, events, shipped_at, delivered_at, estimated_delivery_date),
       payments(id, provider, status, method, amount_paise, captured_at, created_at, provider_payment_id),
       refunds(id, amount_paise, status, reason, created_at, processed_at)`
    )
    .eq("id", orderId)
    .maybeSingle()
  if (!data) return null
  const artworkIds = data.order_items.map((i) => i.artwork_id).filter((x): x is string => Boolean(x))
  const { data: arts } = artworkIds.length ? await createAdminClient().from("artworks").select("id, slug").in("id", artworkIds) : { data: [] }
  const slugs = new Map((arts ?? []).map((a) => [a.id, a.slug]))
  return {
    ...data,
    order_items: data.order_items.map((i) => ({ ...i, slug: i.artwork_id ? slugs.get(i.artwork_id) ?? null : null })),
    order_status_history: data.order_status_history.filter((h) => h.is_customer_visible).sort((a, b) => a.created_at.localeCompare(b.created_at)),
  }
}

export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>
