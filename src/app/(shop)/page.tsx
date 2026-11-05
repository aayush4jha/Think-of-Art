import { getArtworkRail, getCollections, getCoverImages, getNavigation } from "@/server/queries/catalog"
import { getBanners, getBlogPosts, getHomepageSections, getTestimonials, type HomepageSection } from "@/server/queries/content"
import { HeroCarousel } from "@/components/home/hero-carousel"
import { ArtworkRail } from "@/components/home/rail"
import { AdvisoryCta, CategoryTiles, CollectionsEditorial, EditionsSplit, JournalPosts, NewsletterBand, PriceBands, Testimonials, TermTiles } from "@/components/home/sections"
import { ClientArtworkRail } from "@/components/artwork/recent-artworks"
import { JsonLd, organizationJsonLd, websiteJsonLd } from "@/components/common/json-ld"
import { getSettings } from "@/server/settings"
import { siteUrl } from "@/server/env"

type Cfg = { limit?: number; source?: "trending" | "new" | "bestselling" | "featured" | "popular"; category_slug?: string; kind?: "style" | "subject"; featured_only?: boolean; bands?: [number, number | null][] }

async function Section({ section, covers }: { section: HomepageSection; covers: Awaited<ReturnType<typeof getCoverImages>> }) {
  const cfg = (section.config ?? {}) as Cfg
  const title = section.title ?? ""
  switch (section.type) {
    case "hero":
      return <HeroCarousel slides={await getBanners("hero")} />
    case "category_tiles": {
      const nav = await getNavigation()
      return <CategoryTiles title={title} subtitle={section.subtitle} categories={nav.navCategories.slice(0, cfg.limit ?? 8)} covers={covers.categories} />
    }
    case "artwork_rail": {
      const items = await getArtworkRail(cfg.source ?? "trending", cfg.limit ?? 8, cfg.category_slug)
      const href = cfg.source === "new" ? "/art?sort=newest" : cfg.source === "bestselling" ? `/art${cfg.category_slug ? `/${cfg.category_slug}` : ""}?sort=bestselling` : "/art?sort=popular"
      return <ArtworkRail title={title} subtitle={section.subtitle} items={items} href={href} />
    }
    case "collections":
      return <CollectionsEditorial title={title} subtitle={section.subtitle} collections={await getCollections({ featured: cfg.featured_only, limit: cfg.limit ?? 4 })} />
    case "term_tiles": {
      const nav = await getNavigation()
      const kind = cfg.kind ?? "style"
      const terms = (kind === "style" ? nav.styles : nav.subjects).slice(0, cfg.limit ?? 8)
      return <TermTiles title={title} subtitle={section.subtitle} kind={kind} terms={terms} covers={covers.terms} />
    }
    case "editions_split":
      return <EditionsSplit title={title} subtitle={section.subtitle} covers={covers.editions} />
    case "price_bands":
      return <PriceBands title={title} subtitle={section.subtitle} bands={cfg.bands ?? [[0, 1_000_000], [1_000_000, 2_500_000], [2_500_000, 5_000_000], [5_000_000, 10_000_000], [10_000_000, null]]} />
    case "recommended":
      return <ClientArtworkRail mode="recommended" title={title} subtitle={section.subtitle} limit={cfg.limit ?? 8} />
    case "advisory_cta": {
      const banners = await getBanners("hero")
      return <AdvisoryCta title={title} subtitle={section.subtitle} image={banners[banners.length - 1]?.image_url ?? covers.editions.original} />
    }
    case "testimonials":
      return <Testimonials title={title} items={await getTestimonials(cfg.limit ?? 6)} />
    case "blog_posts":
      return <JournalPosts title={title} subtitle={section.subtitle} posts={(await getBlogPosts({ limit: cfg.limit ?? 3 })).items} />
    case "newsletter":
      return <NewsletterBand title={title} subtitle={section.subtitle} />
    default:
      return null
  }
}

export default async function HomePage() {
  const [sections, covers, settings] = await Promise.all([getHomepageSections(), getCoverImages(), getSettings()])
  return (
    <>
      <JsonLd data={[organizationJsonLd(settings, siteUrl), websiteJsonLd(settings, siteUrl)]} />
      {sections.map((s) => (
        <Section key={s.id} section={s} covers={covers} />
      ))}
    </>
  )
}
