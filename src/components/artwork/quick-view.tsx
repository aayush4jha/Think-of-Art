"use client"

import Link from "next/link"
import { useState } from "react"
import { Eye } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatDimensions } from "@/lib/format"
import { EDITION_LABELS } from "@/lib/constants"
import { cn } from "@/lib/utils"
import type { CardData } from "./artwork-card"
import { HungArtwork } from "./artwork-image"
import { Price } from "./price"
import { AddToCartButton } from "./add-to-cart-button"
import { WishlistButton } from "./wishlist-button"
import { AvailabilityLabel } from "./badges"

export function QuickView({ art, className }: { art: CardData; className?: string }) {
  const [open, setOpen] = useState(false)
  const soldOut = art.stock_quantity <= 0
  return (
    <>
      <div className={className}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-10 w-full items-center justify-center gap-2 bg-paper/95 text-[12.5px] font-medium tracking-[0.04em] text-ink shadow-sm backdrop-blur hover:bg-paper"
        >
          <Eye className="size-4" /> Quick view
        </button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl gap-0 overflow-hidden rounded-[2px] p-0 sm:max-w-4xl">
          <div className="grid md:grid-cols-[1.15fr_1fr]">
            <HungArtwork src={art.image_url} alt={art.title} width={art.image_width} height={art.image_height} sizes="(min-width: 768px) 480px, 100vw" frameRatio={1} padding="10%" />
            <div className="flex flex-col p-6 sm:p-8">
              <p className="eyebrow">{EDITION_LABELS[art.edition_type]}</p>
              <DialogTitle className="mt-2 font-display text-3xl leading-tight font-medium">{art.title}</DialogTitle>
              <DialogDescription className="sr-only">Quick view of {art.title}</DialogDescription>
              <dl className="mt-6 space-y-2 border-t border-hairline pt-5 text-sm">
                {art.medium_name && <Row label="Medium" value={art.medium_name} />}
                <Row label="Size" value={formatDimensions(art.width_cm, art.height_cm)} />
                <Row label="Framing" value={art.is_framed ? "Framed, ready to hang" : "Unframed"} />
              </dl>
              <div className="mt-6">
                {soldOut ? <AvailabilityLabel stock={0} edition={art.edition_type} /> : <Price price={art.price_paise} sale={art.sale_price_paise} size="lg" />}
                <div className="mt-1"><AvailabilityLabel stock={art.stock_quantity} edition={art.edition_type} /></div>
              </div>
              <div className="mt-auto flex gap-2 pt-8">
                <AddToCartButton artworkId={art.id} soldOut={soldOut} />
                <WishlistButton artworkId={art.id} title={art.title} variant="full" className="shrink-0" />
              </div>
              <Link href={`/artwork/${art.slug}`} className={cn("mt-4 text-center text-sm link-underline")} onClick={() => setOpen(false)}>
                View full details
              </Link>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  )
}
