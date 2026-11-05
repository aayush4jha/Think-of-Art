import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Quote } from "lucide-react"
import { SectionHeading } from "@/components/common/section-heading"
import { StarRating } from "@/components/common/star-rating"
import { Button } from "@/components/ui/button"
import { NewsletterForm } from "@/components/forms/newsletter-form"
import { formatDate, formatPrice } from "@/lib/format"
import { priceBandHref } from "@/lib/catalog-links"
import { cn } from "@/lib/utils"

export function CategoryTiles({ title, subtitle, categories, covers }: {
  title: string
  subtitle?: string | null
  categories: { slug: string; name: string }[]
  covers: Record<string, string | null>
}) {
  return (
    <section className="container-page py-14 sm:py-20">
      <SectionHeading title={title} subtitle={subtitle} href="/art" linkLabel="All artworks" />
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
        {categories.map((c, i) => (
          <Link key={c.slug} href={`/art/${c.slug}`} className="group block">
            <div className={cn("art-frame relative", i === 0 ? "aspect-[4/5]" : "aspect-[4/5]")}>
              {covers[c.slug] && (
                <Image src={covers[c.slug]!} alt="" fill sizes="(min-width: 1024px) 24vw, 48vw" className="object-cover transition-transform duration-[900ms] ease-[var(--ease-gallery)] group-hover:scale-[1.04]" />
              )}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <h3 className="font-display text-xl sm:text-2xl">{c.name}</h3>
              <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

export function CollectionsEditorial({ title, subtitle, collections }: {
  title: string
  subtitle?: string | null
  collections: { slug: string; title: string; subtitle: string | null; cover_image_url: string | null }[]
}) {
  if (collections.length === 0) return null
  const [lead, ...rest] = collections
  return (
    <section className="bg-wall/70 py-16 sm:py-24">
      <div className="container-page">
        <SectionHeading eyebrow="Curated" title={title} subtitle={subtitle} href="/collections" linkLabel="All collections" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Link href={`/collections/${lead!.slug}`} className="group relative block aspect-[4/5] overflow-hidden bg-wall sm:aspect-[5/4] lg:aspect-auto lg:min-h-[560px]">
            {lead!.cover_image_url && <Image src={lead!.cover_image_url} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover transition-transform duration-[1200ms] ease-[var(--ease-gallery)] group-hover:scale-[1.03]" />}
            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-paper sm:p-10">
              <p className="eyebrow text-paper/75">Collection</p>
              <h3 className="display-lg mt-2">{lead!.title}</h3>
              {lead!.subtitle && <p className="mt-2 max-w-md text-paper/85">{lead!.subtitle}</p>}
            </div>
          </Link>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
            {rest.slice(0, 3).map((c) => (
              <Link key={c.slug} href={`/collections/${c.slug}`} className="group grid grid-cols-[40%_1fr] items-center gap-5 bg-paper p-4 sm:grid-cols-1 lg:grid-cols-[42%_1fr]">
                <div className="relative aspect-square overflow-hidden bg-wall">
                  {c.cover_image_url && <Image src={c.cover_image_url} alt="" fill sizes="(min-width: 1024px) 20vw, 40vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />}
                </div>
                <div>
                  <h3 className="font-display text-2xl leading-tight">{c.title}</h3>
                  {c.subtitle && <p className="mt-2 text-sm text-stone">{c.subtitle}</p>}
                  <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium">Explore <ArrowRight className="size-3.5" /></span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function TermTiles({ title, subtitle, kind, terms, covers }: {
  title: string
  subtitle?: string | null
  kind: "style" | "subject" | "medium" | "color"
  terms: { slug: string; name: string; hex_color?: string | null }[]
  covers: Record<string, string | null>
}) {
  if (kind === "subject") {
    return (
      <section className="container-page py-14 sm:py-20">
        <SectionHeading title={title} subtitle={subtitle} />
        <div className="flex flex-wrap gap-2.5">
          {terms.map((t) => (
            <Link key={t.slug} href={`/art?subject=${t.slug}`} className="group inline-flex h-11 items-center gap-3 border border-hairline bg-white pr-5 pl-1.5 text-sm transition-colors hover:border-ink">
              <span className="relative size-8 overflow-hidden bg-wall">
                {covers[`subject:${t.slug}`] && <Image src={covers[`subject:${t.slug}`]!} alt="" fill sizes="32px" className="object-cover" />}
              </span>
              {t.name}
            </Link>
          ))}
        </div>
      </section>
    )
  }
  return (
    <section className="container-page py-14 sm:py-20">
      <SectionHeading title={title} subtitle={subtitle} href="/art" linkLabel="Browse all styles" />
      <div className="scrollbar-none -mx-4 flex snap-x gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-6 sm:px-0">
        {terms.map((t) => (
          <Link key={t.slug} href={`/art?${kind}=${t.slug}`} className="group w-[42vw] shrink-0 snap-start sm:w-auto">
            <div className="relative aspect-square overflow-hidden rounded-full bg-wall">
              {covers[`${kind}:${t.slug}`] && <Image src={covers[`${kind}:${t.slug}`]!} alt="" fill sizes="(min-width: 640px) 22vw, 42vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.06]" />}
            </div>
            <p className="mt-3 text-center font-display text-xl">{t.name}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}

export function EditionsSplit({ title, subtitle, covers }: { title: string; subtitle?: string | null; covers: { original: string | null; prints: string | null } }) {
  const panels = [
    { key: "original", label: "Originals", copy: "One of a kind, signed and shipped with a certificate of authenticity.", href: "/art?edition=original", img: covers.original },
    { key: "prints", label: "Limited editions & prints", copy: "Numbered, signed editions and archival prints, from ₹2,400.", href: "/art?edition=limited_edition&edition=open_edition", img: covers.prints },
  ]
  return (
    <section className="container-page py-14 sm:py-20">
      <SectionHeading title={title} subtitle={subtitle} align="center" />
      <div className="grid gap-6 md:grid-cols-2">
        {panels.map((p) => (
          <Link key={p.key} href={p.href} className="group relative block aspect-[4/3] overflow-hidden bg-wall">
            {p.img && <Image src={p.img} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-[1200ms] ease-[var(--ease-gallery)] group-hover:scale-[1.03]" />}
            <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/15 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-paper sm:p-8">
              <h3 className="display-md">{p.label}</h3>
              <p className="mt-2 max-w-sm text-sm text-paper/85">{p.copy}</p>
              <span className="mt-5 inline-flex items-center gap-2 text-[13px] font-medium tracking-[0.02em]">Shop {p.label.toLowerCase()} <ArrowRight className="size-4" /></span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

export function PriceBands({ title, subtitle, bands }: { title: string; subtitle?: string | null; bands: [number, number | null][] }) {
  return (
    <section className="border-y border-hairline bg-paper">
      <div className="container-page py-14 sm:py-20">
        <SectionHeading title={title} subtitle={subtitle} />
        <div className="grid grid-cols-2 border-t border-l border-hairline sm:grid-cols-3 lg:grid-cols-5">
          {bands.map(([min, max]) => (
            <Link key={`${min}-${max}`} href={priceBandHref({ min, max })} className="group flex aspect-[4/3] flex-col justify-between border-r border-b border-hairline p-5 transition-colors hover:bg-ink hover:text-paper sm:p-6">
              <span className="eyebrow group-hover:text-paper/70">{max == null ? "Above" : min === 0 ? "Under" : "Between"}</span>
              <span className="font-display text-2xl leading-tight sm:text-3xl">
                {max == null ? formatPrice(min) : min === 0 ? formatPrice(max) : <>{formatPrice(min)}<span className="block text-lg text-stone group-hover:text-paper/70">to {formatPrice(max)}</span></>}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

export function AdvisoryCta({ title, subtitle, image }: { title: string; subtitle?: string | null; image: string | null }) {
  return (
    <section className="container-page py-14 sm:py-20">
      <div className="grid overflow-hidden bg-ink text-paper md:grid-cols-2">
        <div className="flex flex-col justify-center p-8 sm:p-14">
          <p className="eyebrow text-paper/60">Complimentary art advisory</p>
          <h2 className="display-lg mt-4">{title}</h2>
          {subtitle && <p className="mt-4 max-w-md text-paper/80">{subtitle}</p>}
          <ul className="mt-6 space-y-2 text-sm text-paper/80">
            <li>— A personal shortlist for your wall and budget</li>
            <li>— Works shown to scale in a photo of your room</li>
            <li>— Help with framing, hanging and delivery</li>
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-paper text-ink hover:bg-paper/90"><Link href="/advisory">Request advice</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-paper/50 text-paper hover:bg-paper hover:text-ink"><Link href="/contact">Talk to us</Link></Button>
          </div>
        </div>
        <div className="relative min-h-[320px]">
          {image && <Image src={image} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />}
        </div>
      </div>
    </section>
  )
}

export function Testimonials({ title, items }: { title: string; items: { id: string; author_name: string; author_location: string | null; quote: string; rating: number | null }[] }) {
  if (items.length === 0) return null
  return (
    <section className="bg-wall/70 py-16 sm:py-24">
      <div className="container-page">
        <SectionHeading title={title} align="center" />
        <div className="scrollbar-none -mx-4 flex snap-x gap-5 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-3 md:px-0">
          {items.slice(0, 6).map((t) => (
            <figure key={t.id} className="flex w-[80vw] shrink-0 snap-start flex-col bg-paper p-7 md:w-auto">
              <Quote className="size-6 text-brass" strokeWidth={1.4} />
              <blockquote className="mt-4 flex-1 font-display text-xl leading-snug">{t.quote}</blockquote>
              <figcaption className="mt-6 flex items-center justify-between border-t border-hairline pt-4 text-sm">
                <span><span className="font-medium">{t.author_name}</span>{t.author_location && <span className="text-stone"> · {t.author_location}</span>}</span>
                {t.rating && <StarRating value={t.rating} size={12} />}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}

export function JournalPosts({ title, subtitle, posts }: { title: string; subtitle?: string | null; posts: { slug: string; title: string; excerpt: string | null; cover_image_url: string | null; published_at: string | null; reading_minutes: number | null }[] }) {
  if (posts.length === 0) return null
  return (
    <section className="container-page py-14 sm:py-20">
      <SectionHeading eyebrow="Journal" title={title} subtitle={subtitle} href="/blog" linkLabel="Read the journal" />
      <div className="grid gap-x-6 gap-y-10 md:grid-cols-3">
        {posts.map((p) => (
          <Link key={p.slug} href={`/blog/${p.slug}`} className="group block">
            <div className="relative aspect-[3/2] overflow-hidden bg-wall">
              {p.cover_image_url && <Image src={p.cover_image_url} alt="" fill sizes="(min-width: 768px) 32vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />}
            </div>
            <p className="eyebrow mt-4">{formatDate(p.published_at)}{p.reading_minutes ? ` · ${p.reading_minutes} min read` : ""}</p>
            <h3 className="mt-2 font-display text-2xl leading-tight group-hover:underline underline-offset-4">{p.title}</h3>
            {p.excerpt && <p className="mt-2 line-clamp-2 text-sm text-stone">{p.excerpt}</p>}
          </Link>
        ))}
      </div>
    </section>
  )
}

export function NewsletterBand({ title, subtitle }: { title: string; subtitle?: string | null }) {
  return (
    <section className="container-page py-14 sm:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="display-md">{title}</h2>
        {subtitle && <p className="mt-3 text-stone">{subtitle}</p>}
        <NewsletterForm source="homepage" className="mx-auto mt-8 max-w-md" />
      </div>
    </section>
  )
}
