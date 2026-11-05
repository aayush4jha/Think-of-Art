import { NextResponse, type NextRequest } from "next/server"
import { createPublicClient } from "@/lib/supabase/server"
import { rateLimit, RateLimitError } from "@/server/services/rate-limit"

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80)
  if (q.length < 2) return NextResponse.json({ artworks: [], categories: [], terms: [] })
  try {
    await rateLimit("search:suggest", 120, 60)
  } catch (err) {
    if (err instanceof RateLimitError) return NextResponse.json({ error: err.message }, { status: 429 })
    throw err
  }
  const { data, error } = await createPublicClient().rpc("search_suggestions", { p_query: q, p_limit: 5 })
  if (error) return NextResponse.json({ artworks: [], categories: [], terms: [] }, { status: 200 })
  return NextResponse.json(data, { headers: { "Cache-Control": "public, max-age=30, s-maxage=60" } })
}
