"use server"

import { z } from "zod"
import { createAdminClient } from "@/lib/supabase/admin"
import { createPublicClient } from "@/lib/supabase/server"
import { getViewer } from "@/server/auth"
import { getArtworkCardsByIds, searchArtworks, type ArtworkCard } from "@/server/queries/catalog"
import { rateLimit } from "@/server/services/rate-limit"
import { track } from "@/server/services/analytics"

const ids = z.array(z.string().uuid()).max(24)

/** Called once per artwork page view (client effect). */
export async function recordArtworkView(artworkId: string) {
  const id = z.string().uuid().safeParse(artworkId)
  if (!id.success) return
  try {
    await rateLimit("view", 120, 60)
  } catch {
    return
  }
  const viewer = await getViewer()
  const db = createAdminClient()
  await Promise.all([
    db.rpc("increment_artwork_view", { p_artwork_id: id.data }),
    viewer ? db.from("recently_viewed").upsert({ user_id: viewer.id, artwork_id: id.data, viewed_at: new Date().toISOString() }) : null,
    track("product_view", { userId: viewer?.id, artworkId: id.data }),
  ])
}

async function recentIdsFor(localIds: string[]) {
  const viewer = await getViewer()
  if (!viewer) return ids.catch([]).parse(localIds)
  const { data } = await createAdminClient()
    .from("recently_viewed")
    .select("artwork_id")
    .eq("user_id", viewer.id)
    .order("viewed_at", { ascending: false })
    .limit(12)
  const fromDb = (data ?? []).map((r) => r.artwork_id)
  return [...new Set([...fromDb, ...ids.catch([]).parse(localIds)])].slice(0, 12)
}

export async function getRecentlyViewed(localIds: string[], excludeId?: string): Promise<ArtworkCard[]> {
  const recent = (await recentIdsFor(localIds)).filter((i) => i !== excludeId)
  return (await getArtworkCardsByIds(recent)) as unknown as ArtworkCard[]
}

/** "Recommended for you": similar styles/subjects to what was viewed, else popular work. */
export async function getRecommendations(localIds: string[], limit = 8): Promise<ArtworkCard[]> {
  const recent = await recentIdsFor(localIds)
  if (recent.length > 0) {
    const { data } = await createPublicClient()
      .from("artwork_attributes")
      .select("term:taxonomy_terms(kind, slug)")
      .in("artwork_id", recent.slice(0, 6))
    const counts = new Map<string, { kind: string; slug: string; n: number }>()
    for (const row of data ?? []) {
      const t = row.term
      if (!t || (t.kind !== "style" && t.kind !== "subject")) continue
      const key = `${t.kind}:${t.slug}`
      counts.set(key, { kind: t.kind, slug: t.slug, n: (counts.get(key)?.n ?? 0) + 1 })
    }
    const top = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 3)
    const styles = top.filter((t) => t.kind === "style").map((t) => t.slug)
    const subjects = top.filter((t) => t.kind === "subject").map((t) => t.slug)
    const res = await searchArtworks({ styles: styles.length ? styles : undefined, subjects: !styles.length ? subjects : undefined, excludeIds: recent, available: true, perPage: limit })
    if (res.items.length >= 4) return res.items
  }
  return (await searchArtworks({ sort: "popular", available: true, perPage: limit, excludeIds: recent })).items
}
