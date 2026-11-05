import Link from "next/link"
import { Suspense } from "react"
import { Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { RowControls, TermDialog } from "@/components/admin/catalog/taxonomy-ui"
import { cn } from "@/lib/utils"

export const metadata = { title: "Categories & taxonomy" }

const KINDS = [["style", "Styles"], ["medium", "Mediums"], ["subject", "Subjects"], ["color", "Colours"]] as const

export default function CategoriesPage({ searchParams }: PageProps<"/admin/categories">) {
  return (
    <>
      <PageHeader title="Categories & taxonomy" description="Navigation categories and the styles, mediums, subjects and colours used for filtering." />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Content searchParams={searchParams} /></Suspense>
    </>
  )
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/categories">["searchParams"] }) {
  const sp = await searchParams
  const tab = typeof sp.tab === "string" && KINDS.some(([k]) => k === sp.tab) ? (sp.tab as (typeof KINDS)[number][0]) : "categories"
  const supabase = await createClient()
  const tabs = [["categories", "Categories"], ...KINDS] as const
  return (
    <>
      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-hairline">
        {tabs.map(([k, l]) => (
          <Link key={k} href={k === "categories" ? "/admin/categories" : `/admin/categories?tab=${k}`} className={cn("-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm", tab === k ? "border-ink font-medium" : "border-transparent text-stone hover:text-ink")}>{l}</Link>
        ))}
      </div>
      {tab === "categories" ? <Categories supabase={supabase} /> : <Terms supabase={supabase} kind={tab} />}
    </>
  )
}

async function Categories({ supabase }: { supabase: Awaited<ReturnType<typeof createClient>> }) {
  const { data } = await supabase.from("categories").select("id, slug, name, is_active, show_in_nav, term_id, gst_rate_percent, term:taxonomy_terms(kind, name), subcategories(count), artworks(count)").order("sort_order").order("name")
  const rows = data ?? []
  return (
    <>
      <div className="mb-3 flex justify-end"><Button asChild size="sm"><Link href="/admin/categories/new"><Plus /> New category</Link></Button></div>
      <AdminTable head={<tr><th>Category</th><th>Type</th><th className="text-right">Subcategories</th><th className="text-right">Artworks</th><th>Nav</th><th>GST</th><th className="text-right">Order · active</th></tr>}>
        {rows.map((c, i) => (
          <tr key={c.id}>
            <td><Link href={`/admin/categories/${c.id}`} className="font-medium hover:underline">{c.name}</Link><span className="block text-xs text-stone">/art/{c.slug}</span></td>
            <td className="text-stone">{c.term ? `Shows ${c.term.kind}: ${c.term.name}` : "Primary"}</td>
            <td className="text-right tabular-nums">{(c.subcategories as unknown as { count: number }[])[0]?.count ?? 0}</td>
            <td className="text-right tabular-nums">{(c.artworks as unknown as { count: number }[])[0]?.count ?? 0}</td>
            <td>{c.show_in_nav ? "Yes" : <span className="text-stone">No</span>}</td>
            <td className="text-stone">{c.gst_rate_percent != null ? `${c.gst_rate_percent}%` : "Default"}</td>
            <td><RowControls table="categories" id={c.id} active={c.is_active} name={c.name} first={i === 0} last={i === rows.length - 1} /></td>
          </tr>
        ))}
      </AdminTable>
    </>
  )
}

async function Terms({ supabase, kind }: { supabase: Awaited<ReturnType<typeof createClient>>; kind: "style" | "medium" | "subject" | "color" }) {
  const { data } = await supabase.from("taxonomy_terms").select("id, slug, name, description, hex_color, is_active, artwork_attributes(count)").eq("kind", kind).order("sort_order").order("name")
  const rows = data ?? []
  return (
    <>
      <div className="mb-3 flex justify-end"><TermDialog kind={kind} /></div>
      <AdminTable head={<tr><th>Name</th><th>Slug</th><th className="text-right">Artworks</th><th>Status</th><th className="text-right">Edit · order · active</th></tr>}>
        {rows.map((t, i) => (
          <tr key={t.id}>
            <td><span className="flex items-center gap-2 font-medium">{t.hex_color && <span className="size-4 rounded-full border border-black/10" style={{ background: t.hex_color }} />}{t.name}</span></td>
            <td className="text-stone">{t.slug}</td>
            <td className="text-right tabular-nums">{(t.artwork_attributes as unknown as { count: number }[])[0]?.count ?? 0}</td>
            <td><StatusBadge status={t.is_active ? "active" : "inactive"} /></td>
            <td><div className="flex items-center justify-end gap-1"><TermDialog kind={kind} initial={t} /><RowControls table="taxonomy_terms" id={t.id} active={t.is_active} name={t.name} first={i === 0} last={i === rows.length - 1} /></div></td>
          </tr>
        ))}
      </AdminTable>
    </>
  )
}
