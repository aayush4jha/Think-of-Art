import { NextResponse, type NextRequest } from "next/server"
import { revalidateTag } from "next/cache"
import { createAdminClient } from "@/lib/supabase/admin"
import { isAuthorizedCron } from "@/server/cron"
import { TAGS } from "@/server/queries/catalog"

/** Releases stock held by unpaid orders whose reservation window has lapsed. */
export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { data, error } = await createAdminClient().rpc("expire_pending_orders")
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if ((data ?? 0) > 0) revalidateTag(TAGS.artworkLists, "max")
  return NextResponse.json({ expired: data ?? 0 })
}
