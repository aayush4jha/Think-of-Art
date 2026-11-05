"use server"

import { revalidateTag } from "next/cache"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { deriveOrientation } from "@/lib/validation/artwork"
import { assertStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { removeStoredFile } from "@/server/services/uploads"
import { TAGS } from "@/server/queries/catalog"
import { mapDbError, toActionError } from "@/server/errors"
import { uuid } from "./catalog-shared"

const BULK_OPS = ["publish", "unpublish", "archive", "feature", "unfeature"] as const

function revalidateArtworks(ids: string[]) {
  revalidateTag(TAGS.artworkLists, "max")
  for (const id of ids) revalidateTag(TAGS.artwork(id), "max")
}

export async function bulkUpdateArtworks(ids: string[], op: (typeof BULK_OPS)[number]): Promise<ActionResult<{ count: number }>> {
  const parsed = z.object({ ids: z.array(uuid).min(1).max(200), op: z.enum(BULK_OPS) }).safeParse({ ids, op })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const now = new Date().toISOString()
    const patch =
      op === "publish" ? { status: "published" as const }
      : op === "unpublish" ? { status: "unpublished" as const }
      : op === "archive" ? { status: "archived" as const, is_featured: false }
      : { is_featured: op === "feature" }
    const { data, error } = await supabase.from("artworks").update(patch).in("id", parsed.data.ids).select("id")
    if (error) return fail(mapDbError(error.message) ?? "Could not update the selected artworks.")
    if (op === "publish") await supabase.from("artworks").update({ published_at: now }).in("id", parsed.data.ids).is("published_at", null)
    await audit(viewer, `artwork.bulk_${op}`, "artwork", null, `${data.length} artworks`, { ids: parsed.data.ids })
    revalidateArtworks(parsed.data.ids)
    return ok({ count: data.length }, `${data.length} artwork${data.length === 1 ? "" : "s"} updated`)
  } catch (err) {
    return toActionError(err)
  }
}


/** Delete a never-sold artwork, or archive one that has order history. */
export async function removeArtwork(id: string): Promise<ActionResult<{ archived: boolean }>> {
  if (!uuid.safeParse(id).success) return fail("Invalid artwork.")
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { data: art } = await supabase.from("artworks").select("id, title, images:artwork_images(storage_path)").eq("id", id).maybeSingle()
    if (!art) return fail("Artwork not found.")
    const { count } = await supabase.from("order_items").select("id", { count: "exact", head: true }).eq("artwork_id", id)
    if ((count ?? 0) > 0) {
      const { error } = await supabase.from("artworks").update({ status: "archived", is_featured: false }).eq("id", id)
      if (error) throw error
      await audit(viewer, "artwork.archive", "artwork", id, art.title)
      revalidateArtworks([id])
      return ok({ archived: true }, "This artwork has orders, so it was archived instead of deleted")
    }
    const { error } = await supabase.from("artworks").delete().eq("id", id)
    if (error) return fail(mapDbError(error.message) ?? "Could not delete this artwork.")
    for (const img of art.images) if (img.storage_path) await removeStoredFile("artworks", img.storage_path)
    await audit(viewer, "artwork.delete", "artwork", id, art.title)
    revalidateArtworks([id])
    return ok({ archived: false }, "Artwork deleted")
  } catch (err) {
    return toActionError(err)
  }
}

// ---------------------------------------------------------------------------
// CSV bulk import (creates drafts; images are added afterwards in the editor)
// ---------------------------------------------------------------------------
const yes = (v: unknown) => /^(y|yes|true|1)$/i.test(String(v ?? "").trim())
const num = (v: unknown) => (String(v ?? "").trim() === "" ? undefined : Number(String(v).replace(/[,₹\s]/g, "")))
const list = (v: unknown) => String(v ?? "").split(/[|;]/).map((s) => s.trim().toLowerCase()).filter(Boolean)

const csvRow = z
  .object({
    title: z.string().trim().min(2, "title is required").max(160),
    category_slug: z.string().trim().min(1, "category_slug is required"),
    subcategory_slug: z.string().trim().optional(),
    price_inr: z.number({ message: "price_inr must be a number" }).positive("price_inr must be positive"),
    sale_price_inr: z.number().positive().optional(),
    edition_type: z.enum(["original", "limited_edition", "open_edition"]).default("original"),
    edition_size: z.number().int().positive().optional(),
    width_cm: z.number({ message: "width_cm is required" }).positive(),
    height_cm: z.number({ message: "height_cm is required" }).positive(),
    depth_cm: z.number().min(0).optional(),
    year: z.number().int().min(1000).max(2100).optional(),
    stock: z.number().int().min(0).optional(),
    material: z.string().trim().max(160).optional(),
    description: z.string().trim().max(5000).optional(),
    framed: z.boolean(),
    terms: z.array(z.string()),
  })
  .refine((r) => r.sale_price_inr == null || r.sale_price_inr < r.price_inr, { message: "sale_price_inr must be below price_inr" })
  .refine((r) => r.edition_type !== "limited_edition" || r.edition_size, { message: "edition_size is required for limited editions" })

export type ImportRowResult = { row: number; ok: boolean; title?: string; error?: string; id?: string }

export async function importArtworksCsv(rows: Record<string, string>[]): Promise<ActionResult<{ results: ImportRowResult[]; created: number }>> {
  if (!Array.isArray(rows) || rows.length === 0) return fail("The file has no rows.")
  if (rows.length > 500) return fail("Import up to 500 rows at a time.")
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const admin = createAdminClient()
    const [cats, subs, terms] = await Promise.all([
      supabase.from("categories").select("id, slug, term_id"),
      supabase.from("subcategories").select("id, slug, category_id"),
      supabase.from("taxonomy_terms").select("id, kind, slug"),
    ])
    const catBySlug = new Map((cats.data ?? []).filter((c) => !c.term_id).map((c) => [c.slug, c.id]))
    const termByKey = new Map((terms.data ?? []).map((t) => [`${t.kind}:${t.slug}`, t.id]))

    const results: ImportRowResult[] = []
    for (const [i, raw] of rows.entries()) {
      const rowNo = i + 2 // header is row 1
      const parsed = csvRow.safeParse({
        title: raw.title,
        category_slug: raw.category_slug,
        subcategory_slug: raw.subcategory_slug || undefined,
        price_inr: num(raw.price_inr),
        sale_price_inr: num(raw.sale_price_inr),
        edition_type: raw.edition_type?.trim() || undefined,
        edition_size: num(raw.edition_size),
        width_cm: num(raw.width_cm),
        height_cm: num(raw.height_cm),
        depth_cm: num(raw.depth_cm),
        year: num(raw.year),
        stock: num(raw.stock),
        material: raw.material || undefined,
        description: raw.description || undefined,
        framed: yes(raw.framed),
        terms: [
          ...list(raw.styles).map((s) => `style:${s}`),
          ...list(raw.mediums).map((s) => `medium:${s}`),
          ...list(raw.subjects).map((s) => `subject:${s}`),
          ...list(raw.colors).map((s) => `color:${s}`),
        ],
      })
      if (!parsed.success) {
        results.push({ row: rowNo, ok: false, title: raw.title, error: parsed.error.issues.map((x) => x.message).join("; ") })
        continue
      }
      const r = parsed.data
      const categoryId = catBySlug.get(r.category_slug)
      const sub = r.subcategory_slug ? (subs.data ?? []).find((s) => s.slug === r.subcategory_slug && s.category_id === categoryId) : null
      const unknownTerms = r.terms.filter((t) => !termByKey.has(t))
      const problems = [
        !categoryId && `unknown or non-primary category "${r.category_slug}"`,
        r.subcategory_slug && !sub && `unknown subcategory "${r.subcategory_slug}"`,
        unknownTerms.length && `unknown terms ${unknownTerms.join(", ")}`,
      ].filter(Boolean)
      if (problems.length) {
        results.push({ row: rowNo, ok: false, title: r.title, error: problems.join("; ") })
        continue
      }
      const { data: slug } = await admin.rpc("unique_slug", { p_table: "artworks", p_base: r.title })
      const stock = r.edition_type === "original" ? Math.min(r.stock ?? 1, 1) : r.stock ?? 1
      const { data: created, error } = await supabase
        .from("artworks")
        .insert({
          slug: slug ?? `${Date.now()}-${i}`,
          title: r.title,
          category_id: categoryId!,
          subcategory_id: sub?.id ?? null,
          description: r.description ?? null,
          price_paise: Math.round(r.price_inr * 100),
          sale_price_paise: r.sale_price_inr ? Math.round(r.sale_price_inr * 100) : null,
          edition_type: r.edition_type,
          edition_size: r.edition_type === "limited_edition" ? r.edition_size ?? null : null,
          width_cm: r.width_cm,
          height_cm: r.height_cm,
          depth_cm: r.depth_cm ?? null,
          orientation: deriveOrientation(r.width_cm, r.height_cm),
          year_created: r.year ?? null,
          material: r.material ?? null,
          is_framed: r.framed,
          stock_quantity: stock,
          max_per_order: r.edition_type === "original" ? 1 : 3,
          status: "draft",
          created_by: viewer.id,
        })
        .select("id")
        .single()
      if (error || !created) {
        results.push({ row: rowNo, ok: false, title: r.title, error: mapDbError(error?.message) ?? error?.message ?? "insert failed" })
        continue
      }
      const termIds = [...new Set(r.terms.map((t) => termByKey.get(t)!))]
      if (termIds.length) await supabase.from("artwork_attributes").insert(termIds.map((term_id) => ({ artwork_id: created.id, term_id })))
      results.push({ row: rowNo, ok: true, title: r.title, id: created.id })
    }
    const createdCount = results.filter((r) => r.ok).length
    await audit(viewer, "artwork.import", "artwork", null, `${createdCount} drafts imported from CSV`, { rows: rows.length })
    if (createdCount) revalidateTag(TAGS.artworkLists, "max")
    return ok({ results, created: createdCount }, `${createdCount} of ${rows.length} rows imported as drafts`)
  } catch (err) {
    return toActionError(err, "Import failed.")
  }
}
