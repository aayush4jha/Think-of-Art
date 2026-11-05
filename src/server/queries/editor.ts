import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import type { UploadedImage } from "@/components/forms/image-uploader"

/** Options for the artwork editor (primary categories only — term-backed ones are virtual). */
export async function getArtworkFormOptions() {
  const db = createAdminClient()
  const [cats, terms] = await Promise.all([
    db.from("categories").select("id, name, term_id, subcategories(id, name, sort_order)").is("term_id", null).order("sort_order"),
    db.from("taxonomy_terms").select("id, kind, name, hex_color, sort_order").eq("is_active", true).order("sort_order"),
  ])
  return {
    categories: (cats.data ?? []).map((c) => ({ id: c.id, name: c.name, subcategories: [...c.subcategories].sort((a, b) => a.sort_order - b.sort_order) })),
    terms: {
      style: (terms.data ?? []).filter((t) => t.kind === "style"),
      medium: (terms.data ?? []).filter((t) => t.kind === "medium"),
      subject: (terms.data ?? []).filter((t) => t.kind === "subject"),
      color: (terms.data ?? []).filter((t) => t.kind === "color"),
    },
  }
}

export type ArtworkFormOptions = Awaited<ReturnType<typeof getArtworkFormOptions>>

/** Load an artwork into editor shape (staff only, via RLS). */
export async function getArtworkForEditor(id: string) {
  const supabase = await createClient()
  const { data } = await supabase
    .from("artworks")
    .select("*, artwork_images(id, storage_path, url, alt_text, width, height, sort_order, is_primary), artwork_attributes(term_id)")
    .eq("id", id)
    .maybeSingle()
  if (!data) return null
  const images: UploadedImage[] = [...data.artwork_images]
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
    .map((i) => ({ id: i.id, path: i.storage_path, url: i.url, width: i.width, height: i.height, alt: i.alt_text ?? "" }))
  return { artwork: data, images, termIds: data.artwork_attributes.map((a) => a.term_id) }
}

export type EditorArtwork = NonNullable<Awaited<ReturnType<typeof getArtworkForEditor>>>
