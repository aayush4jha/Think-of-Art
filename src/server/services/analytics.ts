import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import { getSessionId } from "@/server/request"

type FunnelEvent = "page_view" | "product_view" | "add_to_cart" | "begin_checkout" | "purchase"

/** First-party funnel event. Never throws — analytics must not break a request. */
export async function track(event: FunnelEvent, data: { userId?: string | null; artworkId?: string; orderId?: string; path?: string } = {}) {
  try {
    const sessionId = (await getSessionId()) ?? "server"
    await createAdminClient().from("analytics_events").insert({
      session_id: sessionId,
      event,
      user_id: data.userId ?? null,
      artwork_id: data.artworkId ?? null,
      order_id: data.orderId ?? null,
      path: data.path ?? null,
    })
  } catch (err) {
    console.warn("[analytics] track failed", err)
  }
}
