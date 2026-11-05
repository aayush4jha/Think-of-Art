import { Clock } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { getArtworkCardsByIds } from "@/server/queries/catalog"
import { ArtworkGrid } from "@/components/artwork/artwork-card"
import { EmptyState } from "@/components/common/empty-state"

export const metadata = { title: "Recently viewed" }

export default async function RecentlyViewedPage() {
  const viewer = await requireUser("/account/recently-viewed")
  const { data } = await (await createClient()).from("recently_viewed").select("artwork_id").eq("user_id", viewer.id).order("viewed_at", { ascending: false }).limit(36)
  const items = await getArtworkCardsByIds((data ?? []).map((d) => d.artwork_id))
  if (items.length === 0) return <EmptyState icon={Clock} title="Nothing here yet" description="Artworks you look at will appear here." action={{ label: "Browse art", href: "/art" }} />
  return (
    <div>
      <h1 className="display-md mb-8">Recently viewed</h1>
      <ArtworkGrid items={items as never} columns={3} />
    </div>
  )
}
