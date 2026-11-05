import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { AdminTable, PageHeader } from "@/components/admin/ui"
import { CategoryForm, RowControls, SubcategoryDialog } from "@/components/admin/catalog/taxonomy-ui"
import { Empty } from "@/components/admin/catalog/common"
import { isUuid } from "@/components/admin/catalog/params"

export const metadata = { title: "Category" }

export default function CategoryPage({ params }: PageProps<"/admin/categories/[id]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Content params={params} /></Suspense>
    </div>
  )
}

async function Content({ params }: { params: PageProps<"/admin/categories/[id]">["params"] }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const supabase = await createClient()
  const [{ data: c }, { data: terms }, { data: subs }] = await Promise.all([
    supabase.from("categories").select("id, name, slug, description, image_url, seo_title, seo_description, gst_rate_percent, show_in_nav, is_active, term_id").eq("id", id).maybeSingle(),
    supabase.from("taxonomy_terms").select("id, kind, name").in("kind", ["style", "subject"]).order("kind").order("sort_order"),
    supabase.from("subcategories").select("id, name, slug, description, is_active, artworks(count)").eq("category_id", id).order("sort_order").order("name"),
  ])
  if (!c) notFound()
  const list = subs ?? []
  return (
    <>
      <PageHeader title={c.name} back={{ href: "/admin/categories", label: "Categories" }} />
      <div className="border border-hairline bg-white p-5"><CategoryForm initial={c} terms={terms ?? []} /></div>
      {!c.term_id && (
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-2xl">Subcategories</h2><SubcategoryDialog categoryId={c.id} /></div>
          <AdminTable head={<tr><th>Name</th><th>Slug</th><th className="text-right">Artworks</th><th className="text-right">Edit · order · active</th></tr>} empty={list.length === 0 ? <Empty>No subcategories yet.</Empty> : undefined}>
            {list.map((s, i) => (
              <tr key={s.id}>
                <td className="font-medium">{s.name}</td>
                <td className="text-stone">/art/{c.slug}/{s.slug}</td>
                <td className="text-right tabular-nums">{(s.artworks as unknown as { count: number }[])[0]?.count ?? 0}</td>
                <td><div className="flex items-center justify-end gap-1"><SubcategoryDialog categoryId={c.id} initial={s} /><RowControls table="subcategories" id={s.id} active={s.is_active} name={s.name} first={i === 0} last={i === list.length - 1} /></div></td>
              </tr>
            ))}
          </AdminTable>
        </section>
      )}
    </>
  )
}
