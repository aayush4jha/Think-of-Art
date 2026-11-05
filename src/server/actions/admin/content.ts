"use server"

import { revalidateTag } from "next/cache"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { assertStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { TAGS } from "@/server/queries/catalog"
import { toActionError } from "@/server/errors"
import type { Json } from "@/types/database"
import { optText, optUrl, slugSchema, uuid } from "./catalog-shared"
import { nextSortOrder, reorderRows } from "./content-shared"

function bust() {
  revalidateTag(TAGS.cms, "max")
}

const href = z
  .string()
  .trim()
  .max(400)
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .refine((v) => !v || v.startsWith("/") || /^https:\/\//.test(v), "Use a site path like /art or a full https:// URL")
const iso = z.string().datetime({ offset: true }).optional().nullable().or(z.literal("").transform(() => null))
const limit = z.coerce.number().int().min(1).max(24)

// ---------------------------------------------------------------------------
// Homepage sections
// ---------------------------------------------------------------------------
const SECTION_CONFIG: Record<string, z.ZodTypeAny> = {
  hero: z.object({}).strict(),
  editions_split: z.object({}).strict(),
  advisory_cta: z.object({}).strict(),
  newsletter: z.object({}).strict(),
  category_tiles: z.object({ limit: limit.optional() }).strict(),
  testimonials: z.object({ limit: limit.optional() }).strict(),
  blog_posts: z.object({ limit: limit.optional() }).strict(),
  recommended: z.object({ limit: limit.optional() }).strict(),
  collections: z.object({ featured_only: z.boolean().optional(), limit: limit.optional() }).strict(),
  term_tiles: z.object({ kind: z.enum(["style", "subject"]), limit: limit.optional() }).strict(),
  artwork_rail: z.object({ source: z.enum(["trending", "new", "bestselling", "featured", "popular"]), limit: limit.optional(), category_slug: z.string().regex(/^[a-z0-9-]+$/).optional() }).strict(),
  price_bands: z.object({ bands: z.array(z.tuple([z.number().int().min(0), z.number().int().positive().nullable()])).min(1).max(8) }).strict(),
}

export async function updateHomepageSection(payload: { id: string; title: string; subtitle: string; configJson: string; is_active: boolean }): Promise<ActionResult> {
  const parsed = z.object({ id: uuid, title: z.string().trim().max(160), subtitle: z.string().trim().max(300), configJson: z.string().max(4000), is_active: z.boolean() }).safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { data: section } = await supabase.from("homepage_sections").select("type, key").eq("id", parsed.data.id).maybeSingle()
    if (!section) return fail("Section not found.")
    let config: unknown
    try {
      config = JSON.parse(parsed.data.configJson || "{}")
    } catch {
      return fail("Options must be valid JSON.", { configJson: ["Invalid JSON"] })
    }
    const schema = SECTION_CONFIG[section.type]
    const check = schema ? schema.safeParse(config) : { success: true as const, data: config }
    if (!check.success) return fail(`Invalid options for a ${section.type} section: ${check.error.issues[0]?.path.join(".")} ${check.error.issues[0]?.message}`, { configJson: [check.error.issues[0]?.message ?? "Invalid"] })
    const { error } = await supabase
      .from("homepage_sections")
      .update({ title: parsed.data.title || null, subtitle: parsed.data.subtitle || null, config: check.data as NonNullable<Json>, is_active: parsed.data.is_active })
      .eq("id", parsed.data.id)
    if (error) throw error
    await audit(viewer, "homepage_section.update", "homepage_section", parsed.data.id, section.key)
    bust()
    return ok(undefined, "Section saved")
  } catch (err) {
    return toActionError(err)
  }
}

const REORDER_TABLES = ["homepage_sections", "homepage_banners", "testimonials", "faqs"] as const

export async function moveContentRow(table: (typeof REORDER_TABLES)[number], id: string, dir: "up" | "down"): Promise<ActionResult> {
  const parsed = z.object({ table: z.enum(REORDER_TABLES), id: uuid, dir: z.enum(["up", "down"]) }).safeParse({ table, id, dir })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    await assertStaff()
    await reorderRows(table, id, dir, table === "homepage_banners" ? "placement" : table === "faqs" ? "category" : undefined)
    bust()
    return ok(undefined, "Order updated")
  } catch (err) {
    return toActionError(err)
  }
}

export async function setContentActive(table: "homepage_sections" | "homepage_banners" | "testimonials" | "faqs", id: string, active: boolean): Promise<ActionResult> {
  const parsed = z.object({ table: z.enum(REORDER_TABLES), id: uuid, active: z.boolean() }).safeParse({ table, id, active })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { error } = await supabase.from(table).update({ is_active: active }).eq("id", id)
    if (error) throw error
    await audit(viewer, `${table}.${active ? "show" : "hide"}`, table, id)
    bust()
    return ok(undefined, active ? "Now visible" : "Hidden")
  } catch (err) {
    return toActionError(err)
  }
}

export async function deleteContentRow(table: "homepage_banners" | "testimonials" | "faqs" | "blog_posts" | "static_pages", id: string): Promise<ActionResult> {
  const parsed = z.object({ table: z.enum(["homepage_banners", "testimonials", "faqs", "blog_posts", "static_pages"]), id: uuid }).safeParse({ table, id })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    if (table === "static_pages") {
      const { data } = await supabase.from("static_pages").select("slug").eq("id", id).maybeSingle()
      if (data && SYSTEM_PAGES.includes(data.slug)) return fail("Built-in pages can be unpublished but not deleted.")
    }
    const { error } = await supabase.from(table).delete().eq("id", id)
    if (error) throw error
    await audit(viewer, `${table}.delete`, table, id)
    bust()
    return ok(undefined, "Deleted")
  } catch (err) {
    return toActionError(err)
  }
}

// ---------------------------------------------------------------------------
// Banners
// ---------------------------------------------------------------------------
const bannerSchema = z
  .object({
    id: uuid.optional(),
    placement: z.enum(["hero", "announcement", "promo"]),
    eyebrow: optText(80),
    title: z.string().trim().min(2, "Enter a title").max(200),
    subtitle: optText(400),
    image_url: optUrl,
    mobile_image_url: optUrl,
    cta_label: optText(60),
    cta_href: href,
    theme: z.enum(["light", "dark"]),
    is_active: z.boolean(),
    starts_at: iso,
    ends_at: iso,
  })
  .refine((b) => b.placement !== "hero" || b.image_url, { message: "Hero banners need an image", path: ["image_url"] })
  .refine((b) => !b.starts_at || !b.ends_at || new Date(b.starts_at) < new Date(b.ends_at), { message: "End must be after start", path: ["ends_at"] })

export async function saveBanner(payload: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = bannerSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  const { id, ...row } = parsed.data
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const values = { ...row, starts_at: row.starts_at ?? null, ends_at: row.ends_at ?? null }
    let savedId = id
    if (id) {
      const { error } = await supabase.from("homepage_banners").update(values).eq("id", id)
      if (error) throw error
    } else {
      const { data, error } = await supabase.from("homepage_banners").insert({ ...values, sort_order: await nextSortOrder("homepage_banners", { col: "placement", val: row.placement }) }).select("id").single()
      if (error) throw error
      savedId = data.id
    }
    await audit(viewer, id ? "banner.update" : "banner.create", "homepage_banner", savedId!, `${row.placement}: ${row.title}`)
    bust()
    return ok({ id: savedId! }, "Banner saved")
  } catch (err) {
    return toActionError(err)
  }
}

// ---------------------------------------------------------------------------
// Blog
// ---------------------------------------------------------------------------
const blogSchema = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(3, "Enter a title").max(200),
  slug: slugSchema,
  excerpt: optText(400),
  cover_image_url: optUrl,
  body_markdown: z.string().max(100_000),
  author_name: optText(120),
  tags: z.array(z.string().trim().min(1).max(40)).max(12),
  status: z.enum(["draft", "published"]),
  published_at: iso,
  seo_title: optText(160),
  seo_description: optText(320),
})

export async function saveBlogPost(payload: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = blogSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  const { id, ...row } = parsed.data
  if (row.status === "published" && row.body_markdown.trim().length < 20) return fail("Write the post before publishing.", { body_markdown: ["Too short to publish"] })
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const values = {
      ...row,
      reading_minutes: Math.max(1, Math.round(row.body_markdown.split(/\s+/).filter(Boolean).length / 200)),
      published_at: row.status === "published" ? row.published_at ?? new Date().toISOString() : row.published_at ?? null,
    }
    let savedId = id
    if (id) {
      const { error } = await supabase.from("blog_posts").update(values).eq("id", id)
      if (error) return fail(error.code === "23505" ? "That slug is already in use." : "Could not save the post.", error.code === "23505" ? { slug: ["Already in use"] } : undefined)
    } else {
      const { data, error } = await supabase.from("blog_posts").insert({ ...values, created_by: viewer.id }).select("id").single()
      if (error) return fail(error.code === "23505" ? "That slug is already in use." : "Could not create the post.", error.code === "23505" ? { slug: ["Already in use"] } : undefined)
      savedId = data.id
    }
    await audit(viewer, id ? "blog.update" : "blog.create", "blog_post", savedId!, `${row.title} (${row.status})`)
    bust()
    return ok({ id: savedId! }, row.status === "published" ? "Post published" : "Draft saved")
  } catch (err) {
    return toActionError(err)
  }
}

// ---------------------------------------------------------------------------
// Testimonials & FAQs
// ---------------------------------------------------------------------------
const testimonialSchema = z.object({
  id: uuid.optional(),
  author_name: z.string().trim().min(2, "Enter a name").max(120),
  author_location: optText(120),
  quote: z.string().trim().min(10, "Enter the quote").max(1000),
  rating: z.coerce.number().int().min(1).max(5).optional().nullable(),
  avatar_url: optUrl,
  is_active: z.boolean(),
})

export async function saveTestimonial(payload: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = testimonialSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  const { id, ...row } = parsed.data
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const values = { ...row, rating: row.rating ?? null }
    let savedId = id
    if (id) {
      const { error } = await supabase.from("testimonials").update(values).eq("id", id)
      if (error) throw error
    } else {
      const { data, error } = await supabase.from("testimonials").insert({ ...values, sort_order: await nextSortOrder("testimonials") }).select("id").single()
      if (error) throw error
      savedId = data.id
    }
    await audit(viewer, id ? "testimonial.update" : "testimonial.create", "testimonial", savedId!, row.author_name)
    bust()
    return ok({ id: savedId! }, "Testimonial saved")
  } catch (err) {
    return toActionError(err)
  }
}

const faqSchema = z.object({
  id: uuid.optional(),
  category: z.string().trim().min(2, "Enter a category").max(60),
  question: z.string().trim().min(5, "Enter the question").max(300),
  answer_markdown: z.string().trim().min(5, "Enter the answer").max(5000),
  is_active: z.boolean(),
})

export async function saveFaq(payload: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = faqSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  const { id, ...row } = parsed.data
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    let savedId = id
    if (id) {
      const { error } = await supabase.from("faqs").update(row).eq("id", id)
      if (error) throw error
    } else {
      const { data, error } = await supabase.from("faqs").insert({ ...row, sort_order: await nextSortOrder("faqs", { col: "category", val: row.category }) }).select("id").single()
      if (error) throw error
      savedId = data.id
    }
    await audit(viewer, id ? "faq.update" : "faq.create", "faq", savedId!, row.question)
    bust()
    return ok({ id: savedId! }, "FAQ saved")
  } catch (err) {
    return toActionError(err)
  }
}

// ---------------------------------------------------------------------------
// Static pages
// ---------------------------------------------------------------------------
const SYSTEM_PAGES = ["about", "shipping-policy", "returns-policy", "privacy-policy", "terms-and-conditions"]

const pageSchema = z.object({
  id: uuid.optional(),
  slug: slugSchema,
  title: z.string().trim().min(2, "Enter a title").max(160),
  summary: optText(300),
  body_markdown: z.string().max(100_000),
  seo_title: optText(160),
  seo_description: optText(320),
  is_published: z.boolean(),
})

export async function saveStaticPage(payload: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = pageSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  const { id, ...row } = parsed.data
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    let savedId = id
    if (id) {
      const { data: current } = await supabase.from("static_pages").select("slug").eq("id", id).maybeSingle()
      if (current && SYSTEM_PAGES.includes(current.slug) && current.slug !== row.slug) return fail("Built-in pages keep their URL.", { slug: ["Cannot be changed"] })
      const { error } = await supabase.from("static_pages").update({ ...row, updated_by: viewer.id }).eq("id", id)
      if (error) return fail(error.code === "23505" ? "That slug is already in use." : "Could not save the page.")
    } else {
      const { data, error } = await supabase.from("static_pages").insert({ ...row, updated_by: viewer.id }).select("id").single()
      if (error) return fail(error.code === "23505" ? "That slug is already in use." : "Could not create the page.", error.code === "23505" ? { slug: ["Already in use"] } : undefined)
      savedId = data.id
    }
    await audit(viewer, id ? "page.update" : "page.create", "static_page", savedId!, row.slug)
    bust()
    return ok({ id: savedId! }, "Page saved")
  } catch (err) {
    return toActionError(err)
  }
}
