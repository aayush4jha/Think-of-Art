import type { Metadata } from "next"
import { Suspense } from "react"
import { Heart } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { siteUrl } from "@/server/env"
import { loadWishlistItems } from "@/server/queries/wishlist"
import { WishlistView } from "@/components/account/wishlist-view"
import { EmptyState } from "@/components/common/empty-state"

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } }

export default function WishlistPage() {
  return (
    <div className="container-page pt-10 pb-16">
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Content /></Suspense>
    </div>
  )
}

async function Content() {
  const viewer = await requireUser("/wishlist")
  const supabase = await createClient()
  const { data: wl } = await supabase.from("wishlists").select("id, is_public, share_token").eq("user_id", viewer.id).maybeSingle()
  const items = wl ? await loadWishlistItems(supabase, wl.id) : []
  if (items.length === 0) return <EmptyState icon={Heart} title="Your wishlist is empty" description="Tap the heart on any artwork to save it here." action={{ label: "Explore artworks", href: "/art" }} />
  return <WishlistView items={items} isPublic={Boolean(wl?.is_public)} shareUrl={wl?.is_public && wl.share_token ? `${siteUrl}/wishlist/shared/${wl.share_token}` : null} />
}
