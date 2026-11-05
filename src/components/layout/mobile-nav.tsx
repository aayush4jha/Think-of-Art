"use client"

import Link from "next/link"
import { useState } from "react"
import { Menu, Search } from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import type { Navigation } from "@/server/queries/catalog"
import { Wordmark } from "@/components/brand/logo"
import { SearchBox } from "./search-box"
import { PRICE_BANDS, priceBandHref } from "@/lib/catalog-links"

export function MobileNav({ nav, popular, siteName }: { nav: Navigation; popular: string[]; siteName: string }) {
  const [open, setOpen] = useState(false)

  const linkCls = "block py-2 text-[15px] text-ink/85 hover:text-ink"
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="grid size-10 place-items-center lg:hidden" aria-label="Open menu">
        <Menu className="size-5" strokeWidth={1.6} />
      </SheetTrigger>
      <SheetContent side="left" className="w-[88vw] max-w-sm gap-0 overflow-y-auto bg-paper p-0" onOpenAutoFocus={(e) => e.preventDefault()} onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
        <SheetHeader className="border-b border-hairline px-5 py-4">
          <SheetTitle><Wordmark name={siteName} className="text-2xl" /></SheetTitle>
        </SheetHeader>
        <div className="px-5 py-4">
          <SearchBox popular={popular} onNavigate={() => setOpen(false)} />
        </div>
        <Accordion type="multiple" className="px-5">
          <AccordionItem value="cats">
            <AccordionTrigger className="text-[15px] font-medium">Shop by category</AccordionTrigger>
            <AccordionContent>
              <Link href="/art" className={linkCls}>All artworks</Link>
              {nav.navCategories.map((c) => (
                <Link key={c.slug} href={`/art/${c.slug}`} className={linkCls}>{c.name}</Link>
              ))}
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="styles">
            <AccordionTrigger className="text-[15px] font-medium">Shop by style</AccordionTrigger>
            <AccordionContent>
              {nav.styles.map((t) => <Link key={t.slug} href={`/art?style=${t.slug}`} className={linkCls}>{t.name}</Link>)}
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="subjects">
            <AccordionTrigger className="text-[15px] font-medium">Shop by subject</AccordionTrigger>
            <AccordionContent>
              {nav.subjects.map((t) => <Link key={t.slug} href={`/art?subject=${t.slug}`} className={linkCls}>{t.name}</Link>)}
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="price">
            <AccordionTrigger className="text-[15px] font-medium">Shop by price</AccordionTrigger>
            <AccordionContent>
              {PRICE_BANDS.map((b) => <Link key={b.label} href={priceBandHref(b)} className={linkCls}>{b.label}</Link>)}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <div className="space-y-1 px-5 py-4">
          {[
            ["Collections", "/collections"],
            ["Art advisory", "/advisory"],
            ["Journal", "/blog"],
            ["Track an order", "/track-order"],
            ["Help & FAQ", "/faq"],
          ].map(([label, href]) => (
            <Link key={href} href={href!} className={linkCls}>{label}</Link>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function MobileSearchButton({ popular }: { popular: string[] }) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="grid size-10 place-items-center lg:hidden" aria-label="Search">
        <Search className="size-[19px]" strokeWidth={1.6} />
      </SheetTrigger>
      <SheetContent side="top" className="bg-paper p-4 pt-12">
        <SheetHeader className="sr-only"><SheetTitle>Search</SheetTitle></SheetHeader>
        <SearchBox popular={popular} autoFocus onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}
