import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"
import type { WishlistItem } from "@/components/account/wishlist-view"

export async function loadWishlistItems(db: SupabaseClient<Database>, wishlistId: string): Promise<WishlistItem[]> {
  const { data } = await db
    .from("wishlist_items")
    .select("artwork_id, price_at_add_paise, added_at, artwork:artworks(id, slug, title, status, price_paise, sale_price_paise, stock_quantity, edition_type, images:artwork_images(url, is_primary, sort_order))")
    .eq("wishlist_id", wishlistId)
    .order("added_at", { ascending: false })
  return (data ?? [])
    .filter((r) => r.artwork)
    .map((r) => {
      const a = r.artwork!
      const img = [...a.images].sort((x, y) => Number(y.is_primary) - Number(x.is_primary) || x.sort_order - y.sort_order)[0]
      return {
        artworkId: a.id, slug: a.slug, title: a.title, imageUrl: img?.url ?? null,
        pricePaise: a.sale_price_paise ?? a.price_paise, priceAtAddPaise: r.price_at_add_paise, stock: a.stock_quantity, edition: a.edition_type,
        available: a.status === "published" && a.stock_quantity > 0,
      }
    })
}
