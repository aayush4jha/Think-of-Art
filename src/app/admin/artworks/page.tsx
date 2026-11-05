import Link from "next/link"
import { Suspense } from "react"
import { Download, Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/admin/ui"
import { ListToolbar, StatusTabs } from "@/components/admin/catalog/common"
import { ArtworksTable, ImportLink, type ArtworkRow } from "@/components/admin/catalog/artworks-table"
import { ilikeTerm, isUuid, listParams } from "@/components/admin/catalog/params"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { ARTWORK_STATUS_LABELS } from "@/lib/constants"
import type { RawSearchParams } from "@/lib/catalog-params"

export const metadata = { title: "Artworks" }

const STATUSES = ["published", "draft", "unpublished", "archived"] as const

export default function ArtworksPage({ searchParams }: PageProps<"/admin/artworks">) {
  return (
    <>
      <PageHeader
        title="Artworks"
        description="Catalogue, moderation queue and inventory."
        actions={
          <>
            <ImportLink />
            <Button asChild variant="outline" size="sm"><a href="/admin/artworks/export" download><Download /> Export CSV</a></Button>
            <Button asChild size="sm"><Link href="/admin/artworks/new"><Plus /> New artwork</Link></Button>
          </>
        }
      />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}>
        <List searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function List({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams
  const { str, page, from, to, pageSize } = listParams(sp)
  const supabase = await createClient()
  const status = str("status")
  const q = str("q")
  const category = str("category")
  const stock = str("stock")

  let query = supabase
    .from("artworks")
    .select("id, slug, title, status, edition_type, price_paise, sale_price_paise, stock_quantity, is_low_stock, is_featured, created_at, category:categories(name), images:artwork_images(url, is_primary, sort_order)", { count: "exact" })
  if (status && (STATUSES as readonly string[]).includes(status)) query = query.eq("status", status as (typeof STATUSES)[number])
  else query = query.neq("status", "archived")
  if (q) query = query.or(`title.ilike.${ilikeTerm(q)},sku.ilike.${ilikeTerm(q)},slug.ilike.${ilikeTerm(q)}`)
  if (isUuid(category)) query = query.eq("category_id", category!)
  if (stock === "low") query = query.eq("is_low_stock", true)
  if (stock === "out") query = query.eq("stock_quantity", 0)
  const { data, count } = await query.order("created_at", { ascending: false }).range(from, to)

  const [cats, ...counts] = await Promise.all([
    supabase.from("categories").select("id, name").is("term_id", null).order("sort_order"),
    ...STATUSES.map((s) => supabase.from("artworks").select("id", { count: "exact", head: true }).eq("status", s)),
  ])

  const rows: ArtworkRow[] = (data ?? []).map((a) => ({
    id: a.id,
    slug: a.slug,
    title: a.title,
    status: a.status,
    edition_type: a.edition_type,
    price_paise: a.price_paise,
    sale_price_paise: a.sale_price_paise,
    stock_quantity: a.stock_quantity,
    is_low_stock: a.is_low_stock,
    is_featured: a.is_featured,
    category: a.category?.name ?? "—",
    image: [...a.images].sort((x, y) => Number(y.is_primary) - Number(x.is_primary) || x.sort_order - y.sort_order)[0]?.url ?? null,
  }))

  return (
    <>
      <StatusTabs
        tabs={[
          { value: "", label: "All active" },
          ...STATUSES.map((s, i) => ({ value: s, label: ARTWORK_STATUS_LABELS[s], count: counts[i]?.count ?? 0 })),
        ]}
      />
      <ListToolbar
        searchPlaceholder="Search title, SKU or slug"
        filters={[
          { name: "category", label: "Category", options: (cats.data ?? []).map((c) => ({ value: c.id, label: c.name })) },
          { name: "stock", label: "Stock", options: [{ value: "low", label: "Low stock" }, { value: "out", label: "Sold out" }] },
        ]}
      />
      <ArtworksTable rows={rows} />
      <p className="mt-3 text-xs text-stone">{count ?? 0} artworks</p>
      <PaginationLinks page={page} pageCount={Math.ceil((count ?? 0) / pageSize)} sp={sp} basePath="/admin/artworks" />
    </>
  )
}
