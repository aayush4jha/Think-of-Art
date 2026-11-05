import type { MetadataRoute } from "next"
import { cacheLife, cacheTag } from "next/cache"
import { createPublicClient } from "@/lib/supabase/server"
import { siteUrl } from "@/server/env"
import { TAGS } from "@/server/queries/catalog"

async function entries(): Promise<MetadataRoute.Sitemap> {
  "use cache"
  cacheLife("hours")
  cacheTag(TAGS.artworkLists, TAGS.collections, TAGS.cms, TAGS.taxonomy)

  const db = createPublicClient()
  const [arts, cats, collections, posts] = await Promise.all([
    db.from("artworks").select("slug, updated_at").eq("status", "published").limit(45000),
    db.from("categories").select("slug, updated_at, subcategories(slug, updated_at, is_active)").eq("is_active", true),
    db.from("collections").select("slug, updated_at").eq("is_active", true),
    db.from("blog_posts").select("slug, updated_at").eq("status", "published"),
  ])
  const u = (path: string, lastModified?: string, priority = 0.6, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] = "weekly") => ({ url: `${siteUrl}${path}`, lastModified, priority, changeFrequency })
  return [
    u("/", undefined, 1, "daily"),
    u("/art", undefined, 0.9, "daily"),
    u("/collections", undefined, 0.8),
    u("/blog", undefined, 0.6),
    ...["about", "contact", "faq", "advisory", "shipping-policy", "returns-policy", "privacy-policy", "terms-and-conditions"].map((p) => u(`/${p}`, undefined, 0.4, "monthly")),
    ...(cats.data ?? []).flatMap((c) => [u(`/art/${c.slug}`, c.updated_at, 0.8, "daily"), ...c.subcategories.filter((s) => s.is_active).map((s) => u(`/art/${c.slug}/${s.slug}`, s.updated_at, 0.7, "daily"))]),
    ...(arts.data ?? []).map((a) => u(`/artwork/${a.slug}`, a.updated_at, 0.7)),
    ...(collections.data ?? []).map((c) => u(`/collections/${c.slug}`, c.updated_at, 0.7)),
    ...(posts.data ?? []).map((p) => u(`/blog/${p.slug}`, p.updated_at, 0.5, "monthly")),
  ]
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return entries()
}
