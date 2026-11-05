import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { PageHeader } from "@/components/admin/ui"
import { NewCategoryForm } from "@/components/admin/catalog/taxonomy-ui"

export const metadata = { title: "New category" }

export default function NewCategoryPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New category" back={{ href: "/admin/categories", label: "Categories" }} />
      <Suspense fallback={<div className="h-64 animate-pulse bg-muted" />}><Form /></Suspense>
    </div>
  )
}

async function Form() {
  const supabase = await createClient()
  const { data } = await supabase.from("taxonomy_terms").select("id, kind, name").in("kind", ["style", "subject"]).order("kind").order("sort_order")
  return <div className="border border-hairline bg-white p-5"><NewCategoryForm terms={data ?? []} /></div>
}
