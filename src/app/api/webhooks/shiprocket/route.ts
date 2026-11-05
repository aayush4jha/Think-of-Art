import { NextResponse, type NextRequest } from "next/server"
import { timingSafeEqual } from "node:crypto"
import { createAdminClient } from "@/lib/supabase/admin"
import { env } from "@/server/env"
import { applyTrackingUpdate } from "@/server/services/shipments"

type Scan = { date?: string; activity?: string; location?: string; "sr-status-label"?: string }

/** Shiprocket tracking webhook. Authenticated with the shared token Shiprocket sends as x-api-key. */
export async function POST(request: NextRequest) {
  const expected = env.SHIPROCKET_WEBHOOK_TOKEN
  const got = request.headers.get("x-api-key") ?? ""
  if (!expected || got.length !== expected.length || !timingSafeEqual(Buffer.from(got), Buffer.from(expected))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }
  const body = (await request.json().catch(() => null)) as { awb?: string; current_status?: string; scans?: Scan[]; etd?: string } | null
  if (!body?.awb || !body.current_status) return NextResponse.json({ status: "ignored" })
  const { data: shipment } = await createAdminClient().from("shipments").select("id").eq("tracking_number", body.awb).maybeSingle()
  if (!shipment) return NextResponse.json({ status: "unknown awb" })
  await applyTrackingUpdate(shipment.id, {
    statusLabel: body.current_status,
    events: (body.scans ?? []).map((s) => ({ at: s.date ? new Date(s.date).toISOString() : new Date().toISOString(), status: s["sr-status-label"] ?? s.activity ?? "", location: s.location })),
    eta: body.etd ? body.etd.slice(0, 10) : null,
  })
  return NextResponse.json({ status: "ok" })
}
