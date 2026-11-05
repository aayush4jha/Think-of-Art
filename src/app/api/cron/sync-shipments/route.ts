import { NextResponse, type NextRequest } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { integrations } from "@/server/env"
import { isAuthorizedCron } from "@/server/cron"
import { trackAwb } from "@/server/integrations/shiprocket"
import { applyTrackingUpdate } from "@/server/services/shipments"

/** Polls Shiprocket for in-flight shipments (backup for missed webhooks). */
export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  if (!integrations.shiprocket) return NextResponse.json({ skipped: "Shiprocket not configured" })
  const { data: list } = await createAdminClient()
    .from("shipments")
    .select("id, tracking_number")
    .eq("provider", "shiprocket")
    .in("status", ["created", "picked_up", "in_transit", "out_for_delivery"])
    .not("tracking_number", "is", null)
    .limit(50)
  let updated = 0
  const failures: string[] = []
  for (const s of list ?? []) {
    try {
      const t = (await trackAwb(s.tracking_number!)).tracking_data
      const acts = t?.shipment_track_activities ?? []
      if (!acts.length) continue
      await applyTrackingUpdate(s.id, {
        statusLabel: acts[0]!["sr-status-label"] ?? acts[0]!.activity,
        events: [...acts].reverse().map((a) => ({ at: new Date(a.date).toISOString(), status: a["sr-status-label"] ?? a.activity, location: a.location })),
        trackingUrl: t?.track_url ?? null,
        eta: t?.etd?.slice(0, 10) ?? null,
      })
      updated++
    } catch (err) {
      failures.push(`${s.tracking_number}: ${(err as Error).message}`)
    }
  }
  return NextResponse.json({ checked: list?.length ?? 0, updated, failures })
}
