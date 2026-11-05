import Link from "next/link"
import type { ArtworkCard as Card } from "@/server/queries/catalog"
import { formatDimensions } from "@/lib/format"
import { cn } from "@/lib/utils"
import { HungArtwork } from "./artwork-image"
import { AvailabilityLabel, EditionBadge } from "./badges"
import { Price } from "./price"
import { WishlistButton } from "./wishlist-button"
import { QuickView } from "./quick-view"
import { AddToCartButton } from "./add-to-cart-button"

export type CardData = Pick<
  Card,
  | "id" | "slug" | "title" | "price_paise" | "sale_price_paise" | "edition_type" | "stock_quantity"
  | "width_cm" | "height_cm" | "image_url" | "image_width" | "image_height" | "secondary_image_url" | "medium_name" | "is_framed"
> & { year_created?: number | null; material?: string | null; category_name?: string | null }

export function ArtworkCard({ art, priority, sizes = "(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw", className }: { art: CardData; priority?: boolean; sizes?: string; className?: string }) {
  const soldOut = art.stock_quantity <= 0
  return (
    <article className={cn("group", className)}>
      <div className="relative">
        <Link href={`/artwork/${art.slug}`} className="block" aria-label={art.title}>
          <HungArtwork
            src={art.image_url}
            alt={art.title}
            width={art.image_width}
            height={art.image_height}
            sizes={sizes}
            priority={priority}
            hoverSrc={art.secondary_image_url}
          />
        </Link>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <EditionBadge edition={art.edition_type} className="pointer-events-auto" />
          <WishlistButton artworkId={art.id} title={art.title} className="pointer-events-auto" />
        </div>
        <QuickView
          art={art}
          className="absolute inset-x-3 bottom-3 hidden translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 focus-within:translate-y-0 focus-within:opacity-100 lg:block"
        />
      </div>
      <div className="mt-3.5 space-y-0.5">
        <h3 className="truncate text-[14.5px] leading-snug font-medium">
          <Link href={`/artwork/${art.slug}`} className="hover:underline underline-offset-4">{art.title}</Link>
        </h3>
        <p className="truncate text-xs text-stone/90">
          {[art.medium_name, formatDimensions(art.width_cm, art.height_cm, null, false)].filter(Boolean).join(" · ")}
        </p>
        <div className="flex items-center justify-between gap-2 pt-1">
          {soldOut ? <AvailabilityLabel stock={0} edition={art.edition_type} /> : <Price price={art.price_paise} sale={art.sale_price_paise} size="sm" />}
          {!soldOut && <AvailabilityLabel stock={art.stock_quantity} edition={art.edition_type} />}
        </div>
      </div>
    </article>
  )
}

export function ArtworkListItem({ art }: { art: CardData }) {
  const soldOut = art.stock_quantity <= 0
  return (
    <article className="grid grid-cols-[120px_1fr] gap-5 border-b border-hairline py-6 sm:grid-cols-[200px_1fr_auto] sm:gap-8">
      <Link href={`/artwork/${art.slug}`} className="relative block">
        <HungArtwork src={art.image_url} alt={art.title} width={art.image_width} height={art.image_height} sizes="200px" frameRatio={1} />
        <WishlistButton artworkId={art.id} title={art.title} className="absolute top-2 right-2" />
      </Link>
      <div className="min-w-0 space-y-1.5">
        <EditionBadge edition={art.edition_type} />
        <h3 className="font-display text-2xl leading-tight">
          <Link href={`/artwork/${art.slug}`} className="hover:underline underline-offset-4">{art.title}</Link>
        </h3>
        <p className="text-sm text-stone">
          {[art.medium_name, art.material, formatDimensions(art.width_cm, art.height_cm), art.is_framed ? "Framed" : null, art.year_created].filter(Boolean).join(" · ")}
        </p>
        <div className="pt-1 sm:hidden">
          {soldOut ? <AvailabilityLabel stock={0} edition={art.edition_type} /> : <Price price={art.price_paise} sale={art.sale_price_paise} />}
        </div>
      </div>
      <div className="col-span-2 flex flex-col items-stretch gap-3 sm:col-span-1 sm:w-48 sm:items-end">
        <div className="hidden sm:block">
          {soldOut ? <AvailabilityLabel stock={0} edition={art.edition_type} /> : <Price price={art.price_paise} sale={art.sale_price_paise} size="lg" />}
        </div>
        <AvailabilityLabel stock={art.stock_quantity} edition={art.edition_type} />
        <AddToCartButton artworkId={art.id} soldOut={soldOut} size="default" />
      </div>
    </article>
  )
}

export function ArtworkGrid({ items, view = "grid", priorityCount = 4, columns = 4 }: { items: CardData[]; view?: "grid" | "list"; priorityCount?: number; columns?: 3 | 4 }) {
  if (view === "list") {
    return <div className="border-t border-hairline">{items.map((a) => <ArtworkListItem key={a.id} art={a} />)}</div>
  }
  return (
    <div className={cn("grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3", columns === 4 && "xl:grid-cols-4")}>
      {items.map((a, i) => <ArtworkCard key={a.id} art={a} priority={i < priorityCount} />)}
    </div>
  )
}
