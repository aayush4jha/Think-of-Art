"use client"

import Image from "next/image"
import Link from "next/link"
import { useState, useTransition } from "react"
import { Copy, Share2, ShoppingBag, Trash2, TrendingDown } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { useViewer } from "@/components/providers/viewer-provider"
import { addToCart } from "@/server/actions/cart"
import { toggleWishlist } from "@/server/actions/engagement"
import { setWishlistSharing } from "@/server/actions/account"
import { formatPrice } from "@/lib/format"
import { EDITION_LABELS } from "@/lib/constants"

export type WishlistItem = { artworkId: string; slug: string; title: string; imageUrl: string | null; pricePaise: number; priceAtAddPaise: number | null; stock: number; edition: "original" | "limited_edition" | "open_edition"; available: boolean }

export function WishlistView({ items, isPublic, shareUrl }: { items: WishlistItem[]; isPublic: boolean; shareUrl: string | null }) {
  const viewer = useViewer()
  const [pending, start] = useTransition()
  const [sharing, setSharing] = useState({ on: isPublic, url: shareUrl })
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="display-lg">Wishlist</h1><p className="mt-2 text-sm text-stone">{items.length} saved {items.length === 1 ? "work" : "works"}. We’ll let you know about price drops and availability.</p></div>
        <div className="flex items-center gap-3 text-sm">
          <Share2 className="size-4 text-stone" />
          <label className="flex items-center gap-2">Share wishlist <Switch checked={sharing.on} disabled={pending} onCheckedChange={(c) => start(async () => { const r = await setWishlistSharing(c); if (r.ok) setSharing({ on: c, url: r.data.url }) })} /></label>
          {sharing.on && sharing.url && <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(sharing.url!); toast.success("Link copied") }}><Copy /> Copy link</Button>}
        </div>
      </div>
      <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
        {items.map((i) => {
          const dropped = i.priceAtAddPaise != null && i.pricePaise < i.priceAtAddPaise
          return (
            <li key={i.artworkId}>
              <Link href={`/artwork/${i.slug}`} className="art-frame relative block aspect-[4/5]">{i.imageUrl && <Image src={i.imageUrl} alt={i.title} fill sizes="(min-width: 1024px) 24vw, 48vw" className="object-contain p-[9%]" />}</Link>
              <p className="eyebrow mt-3">{EDITION_LABELS[i.edition]}</p>
              <p className="truncate text-sm font-medium">{i.title}</p>
              <p className="mt-1 text-sm">{i.available ? formatPrice(i.pricePaise) : <span className="text-vermilion">Sold</span>}</p>
              {dropped && i.available && <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-success"><TrendingDown className="size-3.5" /> Down from {formatPrice(i.priceAtAddPaise!)}</p>}
              <div className="mt-3 flex gap-2">
                {i.available && (
                  <Button size="sm" className="flex-1" disabled={pending} onClick={() => start(async () => {
                    const r = await addToCart(i.artworkId)
                    if (!r.ok) return void toast.error(r.error)
                    await toggleWishlist(i.artworkId)
                    viewer.setCartCount(r.data.cartCount)
                    viewer.setWishlisted(i.artworkId, false)
                    toast.success("Moved to your cart")
                  })}><ShoppingBag /> Move to cart</Button>
                )}
                <Button size="icon-sm" variant="outline" aria-label={`Remove ${i.title}`} disabled={pending} onClick={() => start(async () => { await toggleWishlist(i.artworkId); viewer.setWishlisted(i.artworkId, false) })}><Trash2 /></Button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
