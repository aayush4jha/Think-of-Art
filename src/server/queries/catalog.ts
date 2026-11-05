import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { createPublicClient } from "@/lib/supabase/server"
import type { Database } from "@/types/database"
import type { SortOption } from "@/lib/constants"

type Enums = Database["public"]["Enums"]

/** Cache tags. Mutations call revalidateTag/updateTag with these. */
export const TAGS = {
  taxonomy: "taxonomy",
  artworkLists: "artwork-lists",
  artwork: (id: string) => `artwork:${id}`,
  collections: "collections",
  cms: "cms",
  reviews: (artworkId: string) => `reviews:${artworkId}`,
} as const

export type ArtworkCard = Database["public"]["Functions"]["search_artworks"]["Returns"][number]

export type ArtworkFilters = {
  q?: string
  category?: string
  subcategory?: string
  styles?: string[]
  mediums?: string[]
  subjects?: string[]
  colors?: string[]
  orientations?: Enums["orientation"][]
  sizes?: string[]
  editions?: Enums["edition_type"][]
  minPrice?: number // paise
  maxPrice?: number // paise
  framed?: boolean
  available?: boolean
  featured?: boolean
  newArrivals?: boolean
  collection?: string
  excludeIds?: string[]
  sort?: SortOption
  page?: number
  perPage?: number
}

function arr<T>(v: T[] | undefined): T[] | undefined {
  return v && v.length > 0 ? v : undefined
}

export async function searchArtworks(filters: ArtworkFilters) {
  "use cache"
  cacheLife("minutes")
  cacheTag(TAGS.artworkLists)

  const perPage = Math.min(Math.max(filters.perPage ?? 24, 1), 96)
  const page = Math.max(filters.page ?? 1, 1)
  const { data, error } = await createPublicClient().rpc("search_artworks", {
    p_query: filters.q || undefined,
    p_category_slug: filters.category,
    p_subcategory_slug: filters.subcategory,
    p_style_slugs: arr(filters.styles),
    p_medium_slugs: arr(filters.mediums),
    p_subject_slugs: arr(filters.subjects),
    p_color_slugs: arr(filters.colors),
    p_orientations: arr(filters.orientations),
    p_sizes: arr(filters.sizes),
    p_edition_types: arr(filters.editions),
    p_min_price_paise: filters.minPrice,
    p_max_price_paise: filters.maxPrice,
    p_framed: filters.framed,
    p_available_only: filters.available ?? false,
    p_featured_only: filters.featured ?? false,
    p_new_arrivals: filters.newArrivals ?? false,
    p_collection_slug: filters.collection,
    p_exclude_ids: arr(filters.excludeIds),
    p_sort: filters.sort ?? "recommended",
    p_limit: perPage,
    p_offset: (page - 1) * perPage,
  })
  if (error) {
    console.error("[catalog] search_artworks failed", error.message)
    return { items: [] as ArtworkCard[], total: 0, page, perPage, pageCount: 0 }
  }
  const items = data ?? []
  const total = Number(items[0]?.total_count ?? 0)
  return { items, total, page, perPage, pageCount: Math.ceil(total / perPage) }
}

export async function getArtworkRail(
  source: "trending" | "new" | "bestselling" | "featured" | "popular",
  limit = 8,
  categorySlug?: string
) {
  "use cache"
  cacheLife("minutes")
  cacheTag(TAGS.artworkLists)

  const sort: SortOption =
    source === "new" ? "newest" : source === "bestselling" ? "bestselling" : source === "popular" ? "popular" : "recommended"
  const { items } = await searchArtworks({
    sort,
    perPage: limit,
    category: categorySlug,
    featured: source === "featured" ? true : undefined,
    available: true,
  })
  return items
}

// ---------------------------------------------------------------------------
// Navigation & taxonomy
// ---------------------------------------------------------------------------
export async function getNavigation() {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.taxonomy, TAGS.collections)

  const supabase = createPublicClient()
  const [categories, terms, collections] = await Promise.all([
    supabase
      .from("categories")
      .select("id, slug, name, description, image_url, term_id, show_in_nav, sort_order, subcategories(id, slug, name, sort_order, is_active)")
      .eq("is_active", true)
      .order("sort_order"),
    supabase.from("taxonomy_terms").select("id, kind, slug, name, hex_color, sort_order").eq("is_active", true).order("sort_order"),
    supabase
      .from("collections")
      .select("slug, title, subtitle, cover_image_url")
      .eq("is_active", true)
      .eq("is_featured", true)
      .order("sort_order")
      .limit(2),
  ])
  const cats = (categories.data ?? []).map((c) => ({
    ...c,
    subcategories: (c.subcategories ?? []).filter((s) => s.is_active).sort((a, b) => a.sort_order - b.sort_order),
  }))
  const allTerms = terms.data ?? []
  return {
    categories: cats,
    navCategories: cats.filter((c) => c.show_in_nav),
    styles: allTerms.filter((t) => t.kind === "style"),
    subjects: allTerms.filter((t) => t.kind === "subject"),
    mediums: allTerms.filter((t) => t.kind === "medium"),
    colors: allTerms.filter((t) => t.kind === "color"),
    featuredCollections: collections.data ?? [],
  }
}

export type Navigation = Awaited<ReturnType<typeof getNavigation>>

export async function getCategoryBySlug(slug: string) {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.taxonomy)

  const { data } = await createPublicClient()
    .from("categories")
    .select("*, subcategories(id, slug, name, description, image_url, sort_order, is_active), term:taxonomy_terms(kind, slug, name)")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle()
  if (!data) return null
  return {
    ...data,
    subcategories: (data.subcategories ?? []).filter((s) => s.is_active).sort((a, b) => a.sort_order - b.sort_order),
  }
}

// ---------------------------------------------------------------------------
// Artwork detail
// ---------------------------------------------------------------------------
export async function getArtworkBySlug(slug: string) {
  "use cache"
  cacheLife("minutes")
  cacheTag(TAGS.artworkLists)

  const { data } = await createPublicClient()
    .from("artworks")
    .select(
      `*,
       category:categories(id, slug, name),
       subcategory:subcategories(id, slug, name),
       images:artwork_images(id, url, alt_text, width, height, sort_order, is_primary),
       attributes:artwork_attributes(term:taxonomy_terms(id, kind, slug, name, hex_color))`
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle()
  if (!data) return null
  cacheTag(TAGS.artwork(data.id))

  const images = [...(data.images ?? [])].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
  )
  const terms = (data.attributes ?? []).map((a) => a.term).filter((t): t is NonNullable<typeof t> => Boolean(t))
  return {
    ...data,
    images,
    terms,
    styles: terms.filter((t) => t.kind === "style"),
    subjects: terms.filter((t) => t.kind === "subject"),
    mediums: terms.filter((t) => t.kind === "medium"),
    colors: terms.filter((t) => t.kind === "color"),
  }
}

export type ArtworkDetail = NonNullable<Awaited<ReturnType<typeof getArtworkBySlug>>>

export async function getSimilarArtworks(artwork: { id: string; category: { slug: string } | null; styles: { slug: string }[]; subjects: { slug: string }[] }, limit = 8) {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.artworkLists)

  const byStyle = await searchArtworks({
    styles: artwork.styles.map((s) => s.slug),
    subjects: artwork.subjects.length && !artwork.styles.length ? artwork.subjects.map((s) => s.slug) : undefined,
    excludeIds: [artwork.id],
    available: true,
    perPage: limit,
  })
  if (byStyle.items.length >= Math.min(4, limit)) return byStyle.items
  const byCategory = await searchArtworks({
    category: artwork.category?.slug,
    excludeIds: [artwork.id, ...byStyle.items.map((i) => i.id)],
    available: true,
    perPage: limit - byStyle.items.length,
  })
  return [...byStyle.items, ...byCategory.items]
}

export async function getArtworkCardsByIds(ids: string[]) {
  if (ids.length === 0) return []
  const { data } = await createPublicClient()
    .from("artwork_cards")
    .select("*")
    .in("id", ids.slice(0, 48))
    .eq("status", "published")
  const byId = new Map((data ?? []).map((d) => [d.id, d]))
  return ids.map((id) => byId.get(id)).filter((x): x is NonNullable<typeof x> => Boolean(x))
}

export async function getApprovedReviews(artworkId: string) {
  "use cache"
  cacheLife("minutes")
  cacheTag(TAGS.reviews(artworkId))

  const { data } = await createPublicClient()
    .from("reviews")
    .select("id, rating, title, body, image_urls, is_verified_purchase, created_at, user_id")
    .eq("artwork_id", artworkId)
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(50)
  const reviews = data ?? []
  if (reviews.length === 0) return []
  // Reviewer names are private; expose only "First L." via the service role
  const { createAdminClient } = await import("@/lib/supabase/admin")
  const { data: profiles } = await createAdminClient().from("profiles").select("id, full_name").in("id", [...new Set(reviews.map((r) => r.user_id))])
  const names = new Map((profiles ?? []).map((p) => {
    const [first, ...rest] = (p.full_name ?? "Collector").trim().split(/\s+/)
    return [p.id, rest.length ? `${first} ${rest[rest.length - 1]![0]}.` : first!]
  }))
  return reviews.map(({ user_id, ...r }) => ({ ...r, author: names.get(user_id) ?? "Collector" }))
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------
export async function getCollections(opts: { featured?: boolean; limit?: number } = {}) {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.collections)

  let query = createPublicClient()
    .from("collections")
    .select("id, slug, title, subtitle, description, cover_image_url, is_featured")
    .eq("is_active", true)
    .order("sort_order")
  if (opts.featured) query = query.eq("is_featured", true)
  if (opts.limit) query = query.limit(opts.limit)
  const { data } = await query
  return data ?? []
}

export async function getCollectionBySlug(slug: string) {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.collections)

  const { data } = await createPublicClient().from("collections").select("*").eq("slug", slug).eq("is_active", true).maybeSingle()
  return data
}

export async function getPopularSearches(limit = 8) {
  "use cache"
  cacheLife("hours")

  const { data } = await createPublicClient()
    .from("search_queries")
    .select("query")
    .gt("result_count", 0)
    .order("search_count", { ascending: false })
    .limit(limit)
  return (data ?? []).map((d) => d.query)
}

/** One representative image per category / term for editorial tiles. */
export async function getCoverImages() {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.artworkLists, TAGS.taxonomy)

  const supabase = createPublicClient()
  const [{ data: cards }, { data: cats }, { data: terms }] = await Promise.all([
    supabase
      .from("artwork_cards")
      .select("id, category_slug, attribute_term_ids, image_url, image_width, image_height, is_featured, effective_price_paise, edition_type")
      .eq("status", "published")
      .not("image_url", "is", null)
      .order("is_featured", { ascending: false })
      .order("view_count", { ascending: false })
      .limit(400),
    supabase.from("categories").select("slug, term_id, image_url").eq("is_active", true),
    supabase.from("taxonomy_terms").select("id, kind, slug, image_url").eq("is_active", true),
  ])
  const used = new Set<string>()
  const pickFor = (match: (c: NonNullable<typeof cards>[number]) => boolean) => {
    const list = (cards ?? []).filter(match)
    const fresh = list.find((c) => !used.has(c.id)) ?? list[0]
    if (fresh) used.add(fresh.id)
    return fresh?.image_url ?? null
  }
  const categories: Record<string, string | null> = {}
  for (const c of cats ?? []) {
    categories[c.slug] = c.image_url ?? pickFor((a) => a.category_slug === c.slug || (!!c.term_id && (a.attribute_term_ids ?? []).includes(c.term_id)))
  }
  const termImages: Record<string, string | null> = {}
  for (const t of terms ?? []) {
    termImages[`${t.kind}:${t.slug}`] = t.image_url ?? pickFor((a) => (a.attribute_term_ids ?? []).includes(t.id))
  }
  const editions = {
    original: pickFor((a) => a.edition_type === "original"),
    prints: pickFor((a) => a.edition_type !== "original"),
  }
  const priceBand = (min: number, max: number | null) =>
    pickFor((a) => (a.effective_price_paise ?? 0) >= min && (max == null || (a.effective_price_paise ?? 0) < max))
  return { categories, terms: termImages, editions, priceBand: { under10k: priceBand(0, 1_000_000) } }
}
