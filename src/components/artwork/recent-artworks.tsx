"use client"

import { useEffect, useState } from "react"
import type { ArtworkCard as Card } from "@/server/queries/catalog"
import { getRecentlyViewed, getRecommendations, recordArtworkView } from "@/server/actions/discovery"
import { ArtworkCard } from "./artwork-card"
import { SectionHeading } from "@/components/common/section-heading"
import { Skeleton } from "@/components/ui/skeleton"

const KEY = "toa:recently-viewed"

export function readRecentLocal(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]")
  } catch {
    return []
  }
}

/** Records a view once per page load and remembers it locally for guests. */
export function ViewTracker({ artworkId }: { artworkId: string }) {
  useEffect(() => {
    try {
      const next = [artworkId, ...readRecentLocal().filter((i) => i !== artworkId)].slice(0, 12)
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // storage unavailable
    }
    void recordArtworkView(artworkId)
  }, [artworkId])
  return null
}

export function ClientArtworkRail({ mode, title, subtitle, excludeId, limit = 8 }: { mode: "recent" | "recommended"; title: string; subtitle?: string | null; excludeId?: string; limit?: number }) {
  const [items, setItems] = useState<Card[] | null>(null)

  useEffect(() => {
    let alive = true
    const local = readRecentLocal()
    const load = mode === "recent" ? getRecentlyViewed(local, excludeId) : getRecommendations(local, limit)
    load.then((r) => alive && setItems(r.slice(0, limit))).catch(() => alive && setItems([]))
    return () => {
      alive = false
    }
  }, [mode, excludeId, limit])

  if (items && items.length === 0) return null
  return (
    <section className="container-page py-14 sm:py-20">
      <SectionHeading title={title} subtitle={subtitle} />
      <div className="scrollbar-none -mx-4 flex gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-6 sm:px-0 lg:grid-cols-4">
        {items === null
          ? Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="w-[68vw] shrink-0 sm:w-auto">
                <Skeleton className="aspect-[4/5] w-full rounded-none" />
                <Skeleton className="mt-3 h-4 w-3/4" />
                <Skeleton className="mt-2 h-3 w-1/2" />
              </div>
            ))
          : items.map((a) => <ArtworkCard key={a.id} art={a} className="w-[68vw] shrink-0 sm:w-auto" />)}
      </div>
    </section>
  )
}
