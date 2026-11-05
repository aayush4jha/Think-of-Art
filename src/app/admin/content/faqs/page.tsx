import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { AdminTable, PageHeader } from "@/components/admin/ui"
import { FaqDialog, OrderControls } from "@/components/admin/catalog/content-ui"

export const metadata = { title: "FAQs" }

export default function FaqsPage() {
  return (
    <>
      <PageHeader title="FAQs" description="Questions shown on the Help & FAQ page, grouped by category." />
      <Suspense fallback={<div className="h-64 animate-pulse bg-muted" />}><List /></Suspense>
    </>
  )
}

async function List() {
  const supabase = await createClient()
  const { data } = await supabase.from("faqs").select("id, category, question, answer_markdown, is_active, sort_order").order("category").order("sort_order")
  const rows = data ?? []
  const categories = [...new Set(rows.map((r) => r.category))]
  return (
    <>
      <div className="mb-4 flex justify-end"><FaqDialog categories={categories} /></div>
      <div className="space-y-8">
        {categories.map((cat) => {
          const list = rows.filter((r) => r.category === cat)
          return (
            <section key={cat}>
              <h2 className="mb-2 font-display text-xl">{cat}</h2>
              <AdminTable head={<tr><th>Question</th><th className="text-right">Edit · order · visible</th></tr>}>
                {list.map((f, i) => (
                  <tr key={f.id} className={f.is_active ? undefined : "opacity-60"}>
                    <td><p className="font-medium">{f.question}</p><p className="line-clamp-1 text-xs text-stone">{f.answer_markdown}</p></td>
                    <td><div className="flex items-center justify-end gap-1"><FaqDialog initial={f} categories={categories} /><OrderControls table="faqs" id={f.id} first={i === 0} last={i === list.length - 1} active={f.is_active} name={f.question} deletable /></div></td>
                  </tr>
                ))}
              </AdminTable>
            </section>
          )
        })}
      </div>
    </>
  )
}
