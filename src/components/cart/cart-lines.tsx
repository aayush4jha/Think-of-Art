"use client"

import Image from "next/image"
import Link from "next/link"
import { useTransition } from "react"
import { Heart, Loader2, Minus, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useViewer } from "@/components/providers/viewer-provider"
import { moveCartItemToWishlist, removeFromCart, updateCartQuantity } from "@/server/actions/cart"
import { EDITION_LABELS } from "@/lib/constants"
import { formatDimensions, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { CartLine } from "@/server/services/cart"

export function CartLines({ lines }: { lines: CartLine[] }) {
  return (
    <ul className="divide-y divide-hairline border-y border-hairline">
      {lines.map((l) => <Line key={l.itemId} line={l} />)}
    </ul>
  )
}

function Line({ line: l }: { line: CartLine }) {
  const [pending, start] = useTransition()
  const viewer = useViewer()
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string; data?: unknown }>) =>
    start(async () => {
      const res = await fn()
      if (!res.ok) toast.error(res.error)
      else if (res.message) toast.success(res.message)
      const count = (res.data as { cartCount?: number } | undefined)?.cartCount
      if (typeof count === "number") viewer.setCartCount(count)
      else void viewer.refresh()
    })

  return (
    <li className={cn("grid grid-cols-[96px_1fr] gap-4 py-6 sm:grid-cols-[132px_1fr_auto] sm:gap-6", pending && "opacity-60")}>
      <Link href={`/artwork/${l.slug}`} className="art-frame relative block aspect-square">
        {l.imageUrl && <Image src={l.imageUrl} alt={l.title} fill sizes="132px" className="object-contain p-3" />}
      </Link>
      <div className="min-w-0">
        <p className="eyebrow">{EDITION_LABELS[l.editionType]}</p>
        <h3 className="mt-1 font-display text-xl leading-tight"><Link href={`/artwork/${l.slug}`} className="hover:underline underline-offset-4">{l.title}</Link></h3>
        <p className="mt-1 text-xs text-stone">{formatDimensions(l.widthCm, l.heightCm, null, false)} · Ships in {l.shipsInDays} days</p>
        {!l.available && <p className="mt-2 text-sm font-medium text-vermilion">{l.stock <= 0 ? "Sold — please remove this item" : "No longer available"}</p>}
        {l.available && l.quantity < l.maxQuantity && l.editionType !== "original" && l.stock <= 3 && <p className="mt-2 text-xs text-warning">Only {l.stock} left</p>}
        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
          {l.available && l.maxQuantity > 1 && (
            <div className="flex items-center border border-hairline bg-white">
              <button onClick={() => run(() => updateCartQuantity(l.itemId, l.quantity - 1))} disabled={pending || l.quantity <= 1} className="grid size-8 place-items-center disabled:opacity-30" aria-label={`Decrease quantity of ${l.title}`}><Minus className="size-3.5" /></button>
              <span className="w-8 text-center text-sm tabular-nums">{l.quantity}</span>
              <button onClick={() => run(() => updateCartQuantity(l.itemId, l.quantity + 1))} disabled={pending || l.quantity >= l.maxQuantity} className="grid size-8 place-items-center disabled:opacity-30" aria-label={`Increase quantity of ${l.title}`}><Plus className="size-3.5" /></button>
            </div>
          )}
          <button onClick={() => run(() => moveCartItemToWishlist(l.itemId))} disabled={pending} className="inline-flex items-center gap-1.5 text-ink/80 hover:text-ink"><Heart className="size-3.5" /> Move to wishlist</button>
          <button onClick={() => run(() => removeFromCart(l.itemId))} disabled={pending} className="inline-flex items-center gap-1.5 text-ink/80 hover:text-vermilion"><Trash2 className="size-3.5" /> Remove</button>
          {pending && <Loader2 className="size-3.5 animate-spin text-stone" />}
        </div>
      </div>
      <div className="col-span-2 text-right sm:col-span-1">
        <p className="font-medium tabular-nums">{formatPrice(l.unitPricePaise * l.quantity)}</p>
        {l.listPricePaise > l.unitPricePaise && <p className="text-xs text-stone line-through">{formatPrice(l.listPricePaise * l.quantity)}</p>}
        {l.quantity > 1 && <p className="text-xs text-stone">{formatPrice(l.unitPricePaise)} each</p>}
      </div>
    </li>
  )
}
