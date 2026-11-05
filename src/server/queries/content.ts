import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { createPublicClient } from "@/lib/supabase/server"
import { TAGS } from "./catalog"

export async function getHomepageSections() {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.cms)

  const { data } = await createPublicClient()
    .from("homepage_sections")
    .select("id, key, type, title, subtitle, config, sort_order")
    .eq("is_active", true)
    .order("sort_order")
  return data ?? []
}

export type HomepageSection = Awaited<ReturnType<typeof getHomepageSections>>[number]

export async function getBanners(placement: "hero" | "announcement" | "promo") {
  "use cache"
  cacheLife("minutes")
  cacheTag(TAGS.cms)

  const { data } = await createPublicClient()
    .from("homepage_banners")
    .select("id, eyebrow, title, subtitle, image_url, mobile_image_url, cta_label, cta_href, theme")
    .eq("placement", placement)
    .order("sort_order")
  return data ?? []
}

export async function getTestimonials(limit = 6) {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.cms)

  const { data } = await createPublicClient()
    .from("testimonials")
    .select("id, author_name, author_location, quote, rating, avatar_url")
    .eq("is_active", true)
    .order("sort_order")
    .limit(limit)
  return data ?? []
}

export async function getBlogPosts(opts: { limit?: number; page?: number; tag?: string } = {}) {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.cms)

  const perPage = opts.limit ?? 12
  const page = Math.max(opts.page ?? 1, 1)
  let query = createPublicClient()
    .from("blog_posts")
    .select("id, slug, title, excerpt, cover_image_url, author_name, tags, reading_minutes, published_at", { count: "exact" })
    .eq("status", "published")
    .order("published_at", { ascending: false })
  if (opts.tag) query = query.contains("tags", [opts.tag])
  const { data, count } = await query.range((page - 1) * perPage, page * perPage - 1)
  return { items: data ?? [], total: count ?? 0, pageCount: Math.ceil((count ?? 0) / perPage) }
}

export async function getBlogPost(slug: string) {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.cms)

  const { data } = await createPublicClient().from("blog_posts").select("*").eq("slug", slug).eq("status", "published").maybeSingle()
  return data
}

export async function getFaqs() {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.cms)

  const { data } = await createPublicClient()
    .from("faqs")
    .select("id, category, question, answer_markdown, sort_order")
    .eq("is_active", true)
    .order("category")
    .order("sort_order")
  return data ?? []
}

export async function getStaticPage(slug: string) {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.cms)

  const { data } = await createPublicClient()
    .from("static_pages")
    .select("slug, title, summary, body_markdown, seo_title, seo_description, updated_at")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle()
  return data
}
