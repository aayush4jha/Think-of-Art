"use server"

import { revalidateTag } from "next/cache"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { assertStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { TAGS } from "@/server/queries/catalog"
import { toActionError } from "@/server/errors"
import { optText, optUrl, slugSchema, uuid } from "./catalog-shared"

type Orderable = "categories" | "subcategories" | "taxonomy_terms"

function bust() {
  revalidateTag(TAGS.taxonomy, "max")
  revalidateTag(TAGS.artworkLists, "max")
}

function dbError(code: string | undefined, fallback: string) {
  if (code === "23505") return "That slug is already in use."
  if (code === "23503") return "It is still used by artworks — reassign them first, or deactivate instead."
  return fallback
}

/** Move a row up/down within its scope and renumber sort_order densely. */
async function reorder(table: Orderable, id: string, dir: "up" | "down") {
  const supabase = await createClient()
  const { data: row } = await supabase.from(table).select("*").eq("id", id).maybeSingle()
  if (!row) throw new Error("not found")
  const scope = table === "subcategories" ? { col: "category_id", val: (row as { category_id: string }).category_id } : table === "taxonomy_terms" ? { col: "kind", val: (row as { kind: string }).kind } : null
  let q = supabase.from(table).select("id, sort_order").order("sort_order").order("name")
  if (scope) q = q.eq(scope.col, scope.val)
  const { data: rows } = await q
  const list = [...(rows ?? [])] as { id: string; sort_order: number }[]
  const i = list.findIndex((r) => r.id === id)
  const j = dir === "up" ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j]!, list[i]!]
  await Promise.all(list.map((r, k) => (r.sort_order === (k + 1) * 10 ? null : supabase.from(table).update({ sort_order: (k + 1) * 10 }).eq("id", r.id))))
}

export async function moveTaxonomyItem(table: Orderable, id: string, dir: "up" | "down"): Promise<ActionResult> {
  const parsed = z.object({ table: z.enum(["categories", "subcategories", "taxonomy_terms"]), id: uuid, dir: z.enum(["up", "down"]) }).safeParse({ table, id, dir })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    await assertStaff()
    await reorder(table, id, dir)
    bust()
    return ok(undefined, "Order updated")
  } catch (err) {
    return toActionError(err)
  }
}

export async function setTaxonomyActive(table: Orderable, id: string, active: boolean): Promise<ActionResult> {
  const parsed = z.object({ table: z.enum(["categories", "subcategories", "taxonomy_terms"]), id: uuid, active: z.boolean() }).safeParse({ table, id, active })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { error } = await supabase.from(table).update({ is_active: active }).eq("id", id)
    if (error) throw error
    await audit(viewer, `${table}.${active ? "activate" : "deactivate"}`, table, id)
    bust()
    return ok(undefined, active ? "Activated" : "Deactivated")
  } catch (err) {
    return toActionError(err)
  }
}

export async function deleteTaxonomyItem(table: Orderable, id: string): Promise<ActionResult> {
  const parsed = z.object({ table: z.enum(["categories", "subcategories", "taxonomy_terms"]), id: uuid }).safeParse({ table, id })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    if (table === "taxonomy_terms") {
      const { count } = await supabase.from("artwork_attributes").select("artwork_id", { count: "exact", head: true }).eq("term_id", id)
      if ((count ?? 0) > 0) return fail(`This term is used by ${count} artwork${count === 1 ? "" : "s"}. Deactivate it instead, or remove it from those artworks first.`)
    }
    const { data, error } = await supabase.from(table).delete().eq("id", id).select("name").maybeSingle()
    if (error) return fail(dbError(error.code, "Could not delete this item."))
    await audit(viewer, `${table}.delete`, table, id, data?.name)
    bust()
    return ok(undefined, "Deleted")
  } catch (err) {
    return toActionError(err)
  }
}

const categorySchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(2, "Enter a name").max(80),
  slug: slugSchema,
  description: optText(600),
  image_url: optUrl,
  seo_title: optText(160),
  seo_description: optText(320),
  gst_rate_percent: z.coerce.number().min(0).max(100).optional().nullable(),
  show_in_nav: z.boolean(),
  is_active: z.boolean(),
  term_id: uuid.optional().nullable(),
})

export async function saveCategory(payload: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = categorySchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  const { id, ...row } = parsed.data
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    if (id && row.term_id) {
      const { count } = await supabase.from("artworks").select("id", { count: "exact", head: true }).eq("category_id", id)
      if ((count ?? 0) > 0) return fail("Artworks are assigned to this category, so it can't become term-backed.")
    }
    const values = { ...row, gst_rate_percent: row.gst_rate_percent ?? null, term_id: row.term_id ?? null }
    let savedId = id
    if (id) {
      const { error } = await supabase.from("categories").update(values).eq("id", id)
      if (error) return fail(dbError(error.code, "Could not save the category."), error.code === "23505" ? { slug: ["Already in use"] } : undefined)
    } else {
      const { data: last } = await supabase.from("categories").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle()
      const { data, error } = await supabase.from("categories").insert({ ...values, sort_order: (last?.sort_order ?? 0) + 10 }).select("id").single()
      if (error) return fail(dbError(error.code, "Could not create the category."), error.code === "23505" ? { slug: ["Already in use"] } : undefined)
      savedId = data.id
    }
    await audit(viewer, id ? "category.update" : "category.create", "category", savedId!, row.name)
    bust()
    return ok({ id: savedId! }, "Category saved")
  } catch (err) {
    return toActionError(err)
  }
}

const subcategorySchema = z.object({
  id: uuid.optional(),
  category_id: uuid,
  name: z.string().trim().min(2, "Enter a name").max(80),
  slug: slugSchema,
  description: optText(600),
  image_url: optUrl,
  is_active: z.boolean(),
})

export async function saveSubcategory(payload: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = subcategorySchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  const { id, ...row } = parsed.data
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    let savedId = id
    if (id) {
      const { error } = await supabase.from("subcategories").update(row).eq("id", id)
      if (error) return fail(dbError(error.code, "Could not save."), error.code === "23505" ? { slug: ["Already in use in this category"] } : undefined)
    } else {
      const { data: last } = await supabase.from("subcategories").select("sort_order").eq("category_id", row.category_id).order("sort_order", { ascending: false }).limit(1).maybeSingle()
      const { data, error } = await supabase.from("subcategories").insert({ ...row, sort_order: (last?.sort_order ?? 0) + 10 }).select("id").single()
      if (error) return fail(dbError(error.code, "Could not create."), error.code === "23505" ? { slug: ["Already in use in this category"] } : undefined)
      savedId = data.id
    }
    await audit(viewer, id ? "subcategory.update" : "subcategory.create", "subcategory", savedId!, row.name)
    bust()
    return ok({ id: savedId! }, "Subcategory saved")
  } catch (err) {
    return toActionError(err)
  }
}

const termSchema = z.object({
  id: uuid.optional(),
  kind: z.enum(["style", "medium", "subject", "color"]),
  name: z.string().trim().min(2, "Enter a name").max(60),
  slug: slugSchema,
  description: optText(600),
  image_url: optUrl,
  hex_color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #A23B24").optional().nullable().or(z.literal("").transform(() => null)),
  is_active: z.boolean(),
})

export async function saveTerm(payload: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = termSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  const { id, ...row } = parsed.data
  if (row.kind === "color" && !row.hex_color) return fail("Colours need a hex value.", { hex_color: ["Required for colours"] })
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    let savedId = id
    const values = { ...row, hex_color: row.hex_color ?? null }
    if (id) {
      const { error } = await supabase.from("taxonomy_terms").update(values).eq("id", id)
      if (error) return fail(dbError(error.code, "Could not save."), error.code === "23505" ? { slug: ["Already in use"] } : undefined)
    } else {
      const { data: last } = await supabase.from("taxonomy_terms").select("sort_order").eq("kind", row.kind).order("sort_order", { ascending: false }).limit(1).maybeSingle()
      const { data, error } = await supabase.from("taxonomy_terms").insert({ ...values, sort_order: (last?.sort_order ?? 0) + 10 }).select("id").single()
      if (error) return fail(dbError(error.code, "Could not create."), error.code === "23505" ? { slug: ["Already in use"] } : undefined)
      savedId = data.id
    }
    await audit(viewer, id ? "term.update" : "term.create", "taxonomy_term", savedId!, `${row.kind}: ${row.name}`)
    bust()
    return ok({ id: savedId! }, "Saved")
  } catch (err) {
    return toActionError(err)
  }
}
