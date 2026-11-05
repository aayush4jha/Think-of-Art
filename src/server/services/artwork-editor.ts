import "server-only"
import { revalidateTag } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { deriveOrientation, type ArtworkInput } from "@/lib/validation/artwork"
import { TAGS } from "@/server/queries/catalog"
import { UserFacingError, mapDbError } from "@/server/errors"
import { CATALOG_FOLDER, removeStoredFile } from "@/server/services/uploads"
import type { Viewer } from "@/server/auth"
import type { Database } from "@/types/database"

type Row = Database["public"]["Tables"]["artworks"]["Insert"]

/**
 * Create or update an artwork with its images and taxonomy terms.
 * Writes go through the caller's RLS-scoped client (staff only), so database
 * policies still apply.
 */
export async function saveArtwork(input: ArtworkInput, viewer: Viewer): Promise<{ id: string; slug: string; status: string }> {
  const supabase = await createClient()
  const admin = createAdminClient()

  if (input.status === "published" && input.images.length === 0) throw new UserFacingError("Add at least one image before publishing.")

  let existing: { id: string; slug: string; status: Database["public"]["Enums"]["artwork_status"]; published_at: string | null } | null = null
  if (input.id) {
    const { data } = await supabase.from("artworks").select("id, slug, status, published_at").eq("id", input.id).maybeSingle()
    if (!data) throw new UserFacingError("Artwork not found.")
    existing = data
  }

  const base: Row = {
    title: input.title,
    category_id: input.categoryId,
    subcategory_id: input.subcategoryId ?? null,
    description: input.description,
    price_paise: input.priceRupees,
    sale_price_paise: input.salePriceRupees,
    edition_type: input.editionType,
    edition_size: input.editionType === "limited_edition" ? input.editionSize ?? null : null,
    edition_number: input.editionNumber,
    material: input.material,
    width_cm: input.widthCm,
    height_cm: input.heightCm,
    depth_cm: input.depthCm ?? null,
    weight_kg: input.weightKg ?? null,
    orientation: input.orientation ?? deriveOrientation(input.widthCm, input.heightCm),
    year_created: input.yearCreated ?? null,
    is_framed: input.isFramed,
    framing_details: input.framingDetails,
    ready_to_hang: input.readyToHang,
    has_certificate: input.hasCertificate,
    authenticity_details: input.authenticityDetails,
    shipping_details: input.shippingDetails,
    ships_in_days: input.shipsInDays,
    stock_quantity: input.stockQuantity,
    max_per_order: input.editionType === "original" ? 1 : input.maxPerOrder,
    low_stock_threshold: input.lowStockThreshold,
    slug: existing?.slug ?? "pending",
  }

  {
    const status = input.status ?? existing?.status ?? "draft"
    Object.assign(base, {
      status,
      is_featured: input.isFeatured ?? false,
      is_bestseller: input.isBestseller ?? false,
      is_trending: input.isTrending ?? false,
      seo_title: input.seoTitle,
      seo_description: input.seoDescription,
      sku: input.sku,
      ...(status === "published" && !existing?.published_at ? { published_at: new Date().toISOString() } : {}),
    })
  }

  if (!existing) {
    const { data: slug } = await admin.rpc("unique_slug", { p_table: "artworks", p_base: input.title })
    base.slug = slug ?? `${Date.now()}`
    base.created_by = viewer.id
  }

  const write = existing
    ? supabase.from("artworks").update(base).eq("id", existing.id).select("id, slug, status").single()
    : supabase.from("artworks").insert(base).select("id, slug, status").single()
  const { data: saved, error } = await write
  if (error) throw new UserFacingError(mapDbError(error.message) ?? "Could not save the artwork. Please check the details and try again.")

  // --- Terms
  const { data: currentTerms } = await supabase.from("artwork_attributes").select("term_id").eq("artwork_id", saved.id)
  const have = new Set((currentTerms ?? []).map((t) => t.term_id))
  const want = new Set(input.termIds)
  const toRemove = [...have].filter((t) => !want.has(t))
  const toAdd = [...want].filter((t) => !have.has(t))
  if (toRemove.length) await supabase.from("artwork_attributes").delete().eq("artwork_id", saved.id).in("term_id", toRemove)
  if (toAdd.length) {
    const { error: termErr } = await supabase.from("artwork_attributes").insert(toAdd.map((term_id) => ({ artwork_id: saved.id, term_id })))
    if (termErr) throw new UserFacingError("Could not save styles and subjects.")
  }

  // --- Images (first is primary). Only accept files from the catalogue upload folder.
  const { data: currentImages } = await supabase.from("artwork_images").select("id, storage_path, url").eq("artwork_id", saved.id)
  const keepIds = new Set(input.images.map((i) => i.id).filter(Boolean))
  const removed = (currentImages ?? []).filter((i) => !keepIds.has(i.id))
  if (removed.length) {
    await supabase.from("artwork_images").delete().in("id", removed.map((r) => r.id))
    for (const r of removed) if (r.storage_path) await removeStoredFile("artworks", r.storage_path)
  }
  // Clear primary flags first to satisfy the one-primary unique index
  await supabase.from("artwork_images").update({ is_primary: false }).eq("artwork_id", saved.id)
  for (const [i, img] of input.images.entries()) {
    if (img.path && !img.path.startsWith(`${CATALOG_FOLDER}/`)) throw new UserFacingError("One of the images could not be verified. Please upload it again.")
    const row = { artwork_id: saved.id, storage_path: img.path, url: img.url, alt_text: img.alt || `${input.title}${i ? ` — view ${i + 1}` : ""}`, width: img.width, height: img.height, sort_order: i, is_primary: i === 0 }
    const { error: imgErr } = img.id ? await supabase.from("artwork_images").update(row).eq("id", img.id) : await supabase.from("artwork_images").insert(row)
    if (imgErr) throw new UserFacingError("Could not save images.")
  }

  revalidateTag(TAGS.artworkLists, "max")
  revalidateTag(TAGS.artwork(saved.id), "max")
  return saved
}
