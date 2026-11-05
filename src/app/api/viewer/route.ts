import { NextResponse } from "next/server"
import { getViewer } from "@/server/auth"
import { getCartCount } from "@/server/services/cart"
import { createClient } from "@/lib/supabase/server"

/** Per-visitor state for client components (header counts, wishlist hearts). Never cached. */
export async function GET() {
  const viewer = await getViewer()
  const cartCount = await getCartCount()
  if (!viewer) {
    return NextResponse.json({ user: null, cartCount, wishlistIds: [], unreadNotifications: 0 }, { headers: { "Cache-Control": "private, no-store" } })
  }
  const supabase = await createClient()
  const [wishlist, unread] = await Promise.all([
    supabase.from("wishlists").select("wishlist_items(artwork_id)").eq("user_id", viewer.id).maybeSingle(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", viewer.id).is("read_at", null),
  ])
  return NextResponse.json(
    {
      user: {
        id: viewer.id,
        name: viewer.profile?.full_name ?? null,
        email: viewer.email,
        avatarUrl: viewer.profile?.avatar_url ?? null,
        isStaff: viewer.isStaff,
        isAdvisor: viewer.isAdvisor,
      },
      cartCount,
      wishlistIds: (wishlist.data?.wishlist_items ?? []).map((w) => w.artwork_id),
      unreadNotifications: unread.count ?? 0,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  )
}
