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

const collectionSchema = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(2, "Enter a title").max(120),
  slug: slugSchema,
  subtitle: optText(200),
  description: optText(3000),
  cover_image_url: optUrl,
  is_featured: z.boolean(),
  is_active: z.boolean(),
  seo_title: optText(160),
  seo_description: optText(320),
  rules: z.object({
    min_price_rupees: z.coerce.number().min(0).optional().nullable(),
    max_price_rupees: z.coerce.number().min(0).optional().nullable(),
    category_slug: z.string().trim().max(80).optional().nullable(),
    edition_type: z.enum(["original", "limited_edition", "open_edition"]).optional().nullable(),
    term_slug: z.string().trim().max(80).optional().nullable(),
  }),
  artworkIds: z.array(uuid).max(300),
})

function bust() {
  revalidateTag(TAGS.collections, "max")
  revalidateTag(TAGS.artworkLists, "max")
}

export async function saveCollection(payload: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = collectionSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  const { id, rules: r, artworkIds, ...fields } = parsed.data
  const rules: Record<string, string | number> = {}
  if (r.min_price_rupees) rules.min_price_paise = Math.round(r.min_price_rupees * 100)
  if (r.max_price_rupees) rules.max_price_paise = Math.round(r.max_price_rupees * 100)
  if (r.category_slug) rules.category_slug = r.category_slug
  if (r.edition_type) rules.edition_type = r.edition_type
  if (r.term_slug) rules.term_slug = r.term_slug
  if (rules.min_price_paise && rules.max_price_paise && rules.min_price_paise >= rules.max_price_paise) {
    return fail("Minimum price must be below the maximum.", { "rules.max_price_rupees": ["Must be above the minimum"] })
  }
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const values = { ...fields, rules: rules as unknown as NonNullable<Json> }
    let savedId = id
    if (id) {
      const { error } = await supabase.from("collections").update(values).eq("id", id)
      if (error) return fail(error.code === "23505" ? "That slug is already in use." : "Could not save the collection.", error.code === "23505" ? { slug: ["Already in use"] } : undefined)
    } else {
      const { data: last } = await supabase.from("collections").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle()
      const { data, error } = await supabase.from("collections").insert({ ...values, sort_order: (last?.sort_order ?? 0) + 1 }).select("id").single()
      if (error) return fail(error.code === "23505" ? "That slug is already in use." : "Could not create the collection.", error.code === "23505" ? { slug: ["Already in use"] } : undefined)
      savedId = data.id
    }
    // Replace hand-picked membership in the given order
    await supabase.from("collection_artworks").delete().eq("collection_id", savedId!)
    if (artworkIds.length) {
      const { error } = await supabase.from("collection_artworks").insert([...new Set(artworkIds)].map((artwork_id, i) => ({ collection_id: savedId!, artwork_id, sort_order: i })))
      if (error) return fail("Could not save the selected artworks.")
    }
    await audit(viewer, id ? "collection.update" : "collection.create", "collection", savedId!, fields.title, { artworks: artworkIds.length, rules })
    bust()
    return ok({ id: savedId! }, "Collection saved")
  } catch (err) {
    return toActionError(err)
  }
}

export async function deleteCollection(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return fail("Invalid collection.")
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { data, error } = await supabase.from("collections").delete().eq("id", id).select("title").maybeSingle()
    if (error) throw error
    await audit(viewer, "collection.delete", "collection", id, data?.title)
    bust()
    return ok(undefined, "Collection deleted")
  } catch (err) {
    return toActionError(err)
  }
}

export async function moveCollection(id: string, dir: "up" | "down"): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || !["up", "down"].includes(dir)) return fail("Invalid request.")
  try {
    await assertStaff()
    const supabase = await createClient()
    const { data } = await supabase.from("collections").select("id, sort_order").order("sort_order").order("title")
    const list = [...(data ?? [])]
    const i = list.findIndex((c) => c.id === id)
    const j = dir === "up" ? i - 1 : i + 1
    if (i < 0 || j < 0 || j >= list.length) return ok(undefined)
    ;[list[i], list[j]] = [list[j]!, list[i]!]
    await Promise.all(list.map((c, k) => supabase.from("collections").update({ sort_order: k + 1 }).eq("id", c.id)))
    bust()
    return ok(undefined, "Order updated")
  } catch (err) {
    return toActionError(err)
  }
}

export type PickerArtwork = { id: string; title: string; image: string | null; status: string }

/** Search artworks for the collection / recommendation picker. */
export async function searchArtworksForPicker(q: string): Promise<ActionResult<PickerArtwork[]>> {
  try {
    await assertStaff()
    const term = z.string().trim().max(80).catch("").parse(q).replace(/[%_,()]/g, " ")
    const supabase = await createClient()
    let query = supabase.from("artworks").select("id, title, status, images:artwork_images(url, is_primary)").eq("status", "published").order("published_at", { ascending: false }).limit(20)
    if (term) query = query.ilike("title", `%${term}%`)
    const { data } = await query
    return ok((data ?? []).map((a) => ({ id: a.id, title: a.title, status: a.status, image: a.images.find((i) => i.is_primary)?.url ?? a.images[0]?.url ?? null })))
  } catch (err) {
    return toActionError(err)
  }
}
