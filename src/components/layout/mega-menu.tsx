"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { ChevronDown } from "lucide-react"
import type { Navigation } from "@/server/queries/catalog"
import { cn } from "@/lib/utils"
import { PRICE_BANDS, priceBandHref } from "@/lib/catalog-links"

type MenuKey = "shop" | "paintings" | "traditional" | null

export function MegaMenu({ nav }: { nav: Navigation }) {
  const [open, setOpen] = useState<MenuKey>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const enter = (key: MenuKey) => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    setOpen(key)
  }
  const leave = () => {
    closeTimer.current = setTimeout(() => setOpen(null), 120)
  }

  const paintings = nav.categories.find((c) => c.slug === "paintings")
  const folk = nav.categories.find((c) => c.slug === "folk-art")
  const traditional = nav.categories.find((c) => c.slug === "traditional-art")
  const collection = nav.featuredCollections[0]

  const trigger = (key: Exclude<MenuKey, null>, label: string, href: string) => (
    <div className="relative" onMouseEnter={() => enter(key)} onMouseLeave={leave}>
      <Link
        href={href}
        aria-expanded={open === key}
        aria-haspopup="true"
        onFocus={() => enter(key)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault()
            setOpen(key)
          }
        }}
        className={cn("inline-flex h-12 items-center gap-1 text-[13px] tracking-[0.02em] text-ink/85 transition-colors hover:text-ink", open === key && "text-ink")}
      >
        {label}
        <ChevronDown className={cn("size-3.5 transition-transform", open === key && "rotate-180")} aria-hidden />
      </Link>
    </div>
  )

  const plain = (label: string, href: string) => (
    <Link href={href} className="inline-flex h-12 items-center text-[13px] tracking-[0.02em] text-ink/85 transition-colors hover:text-ink">
      {label}
    </Link>
  )

  return (
    <nav
      aria-label="Main"
      className="relative hidden border-t border-hairline lg:block"
      onMouseLeave={leave}
      onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(null)}
    >
      <div className="container-page flex items-center gap-7">
        {trigger("shop", "Shop art", "/art")}
        {trigger("paintings", "Paintings", "/art/paintings")}
        {plain("Prints & editions", "/art/prints")}
        {plain("Sculpture", "/art/sculptures")}
        {plain("Photography", "/art/photography")}
        {trigger("traditional", "Folk & traditional", "/art/folk-art")}
        {plain("Collections", "/collections")}
        {plain("Art advisory", "/advisory")}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            key={open}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            onMouseEnter={() => enter(open)}
            onMouseLeave={leave}
            className="absolute inset-x-0 top-full z-40 border-y border-hairline bg-paper shadow-[0_24px_48px_-24px_rgb(27_26_24/0.25)]"
          >
            <div className="container-page grid grid-cols-12 gap-10 py-10">
              {open === "shop" && (
                <>
                  <MenuColumn title="Categories" className="col-span-4" columns={2} links={nav.navCategories.map((c) => ({ label: c.name, href: `/art/${c.slug}` }))} />
                  <MenuColumn title="By style" className="col-span-2" links={nav.styles.slice(0, 9).map((t) => ({ label: t.name, href: `/art?style=${t.slug}` }))} />
                  <MenuColumn title="By subject" className="col-span-2" links={nav.subjects.slice(0, 9).map((t) => ({ label: t.name, href: `/art?subject=${t.slug}` }))} />
                  <MenuColumn title="By price" className="col-span-2" links={PRICE_BANDS.map((b) => ({ label: b.label, href: priceBandHref(b) }))} extra={[{ label: "New arrivals", href: "/art?sort=newest" }, { label: "Originals only", href: "/art?edition=original" }]} />
                  <FeatureTile className="col-span-2" collection={collection} />
                </>
              )}
              {open === "paintings" && paintings && (
                <>
                  <MenuColumn title="By medium" className="col-span-3" links={[{ label: "All paintings", href: "/art/paintings" }, ...paintings.subcategories.map((s) => ({ label: s.name, href: `/art/paintings/${s.slug}` }))]} />
                  <MenuColumn title="Popular styles" className="col-span-3" links={nav.styles.slice(0, 7).map((t) => ({ label: `${t.name} paintings`, href: `/art/paintings?style=${t.slug}` }))} />
                  <MenuColumn title="Under budget" className="col-span-3" links={PRICE_BANDS.slice(0, 4).map((b) => ({ label: b.label, href: priceBandHref(b, "/art/paintings") }))} extra={[{ label: "Large statement works", href: "/art/paintings?size=large" }]} />
                  <FeatureTile className="col-span-3" collection={nav.featuredCollections[1] ?? collection} />
                </>
              )}
              {open === "traditional" && (
                <>
                  {folk && <MenuColumn title="Folk art" className="col-span-3" links={[{ label: "All folk art", href: "/art/folk-art" }, ...folk.subcategories.map((s) => ({ label: s.name, href: `/art/folk-art/${s.slug}` }))]} />}
                  {traditional && <MenuColumn title="Traditional painting" className="col-span-3" links={[{ label: "All traditional art", href: "/art/traditional-art" }, ...traditional.subcategories.map((s) => ({ label: s.name, href: `/art/traditional-art/${s.slug}` }))]} />}
                  <MenuColumn title="Explore" className="col-span-3" links={[{ label: "Religious & spiritual art", href: "/art/religious-art" }, { label: "Mythology", href: "/art?subject=mythology" }, { label: "Indian traditional art collection", href: "/collections/indian-traditional-art" }]} />
                  <FeatureTile className="col-span-3" collection={collection} />
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  )
}

function MenuColumn({ title, links, extra, className, columns = 1 }: { title: string; links: { label: string; href: string }[]; extra?: { label: string; href: string }[]; className?: string; columns?: number }) {
  return (
    <div className={className}>
      <p className="eyebrow mb-4">{title}</p>
      <ul className={cn("space-y-2.5", columns === 2 && "grid grid-cols-2 gap-x-6 space-y-0 gap-y-2.5")}>
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-sm text-ink/80 transition-colors hover:text-ink">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
      {extra && (
        <ul className="mt-5 space-y-2.5 border-t border-hairline pt-5">
          {extra.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="text-sm font-medium text-ink hover:underline underline-offset-4">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function FeatureTile({ collection, className }: { collection?: Navigation["featuredCollections"][number]; className?: string }) {
  if (!collection) return <div className={className} />
  return (
    <Link href={`/collections/${collection.slug}`} className={cn("group block", className)}>
      <div className="art-frame relative aspect-[4/5]">
        {collection.cover_image_url && (
          <Image src={collection.cover_image_url} alt="" fill sizes="280px" className="object-cover transition-transform duration-700 ease-[var(--ease-gallery)] group-hover:scale-[1.03]" />
        )}
      </div>
      <p className="eyebrow mt-3">Featured collection</p>
      <p className="mt-1 font-display text-xl leading-tight">{collection.title}</p>
    </Link>
  )
}

