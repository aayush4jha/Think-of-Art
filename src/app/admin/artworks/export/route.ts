import Papa from "papaparse"
import { createClient } from "@/lib/supabase/server"
import { assertStaff, AuthError } from "@/server/auth"
import { audit } from "@/server/services/audit"

/** CSV export of the catalogue (staff only). Columns match the import format plus status/ids. */
export async function GET() {
  let viewer
  try {
    viewer = await assertStaff()
  } catch (err) {
    return new Response(err instanceof AuthError ? err.message : "Forbidden", { status: 403 })
  }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("artworks")
    .select("id, slug, sku, title, status, edition_type, edition_size, price_paise, sale_price_paise, width_cm, height_cm, depth_cm, year_created, stock_quantity, material, is_framed, is_featured, view_count, sales_count, created_at, category:categories(slug), subcategory:subcategories(slug), attrs:artwork_attributes(term:taxonomy_terms(kind, slug))")
    .order("created_at", { ascending: false })
    .limit(10000)
  if (error) return new Response("Export failed", { status: 500 })
  const terms = (a: NonNullable<typeof data>[number], kind: string) => a.attrs.map((x) => x.term).filter((t) => t?.kind === kind).map((t) => t!.slug).join("|")
  const csv = Papa.unparse(
    (data ?? []).map((a) => ({
      id: a.id, slug: a.slug, sku: a.sku ?? "", status: a.status, title: a.title,
      category_slug: a.category?.slug ?? "", subcategory_slug: a.subcategory?.slug ?? "",
      price_inr: a.price_paise / 100, sale_price_inr: a.sale_price_paise ? a.sale_price_paise / 100 : "",
      edition_type: a.edition_type, edition_size: a.edition_size ?? "",
      width_cm: a.width_cm, height_cm: a.height_cm, depth_cm: a.depth_cm ?? "", year: a.year_created ?? "",
      stock: a.stock_quantity, material: a.material ?? "", framed: a.is_framed ? "yes" : "no", featured: a.is_featured ? "yes" : "no",
      styles: terms(a, "style"), mediums: terms(a, "medium"), subjects: terms(a, "subject"), colors: terms(a, "color"),
      views: a.view_count, sales: a.sales_count, created_at: a.created_at,
    }))
  )
  await audit(viewer, "artwork.export", "artwork", null, `${data?.length ?? 0} rows`)
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="artworks-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
