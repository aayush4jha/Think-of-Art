import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { PageHeader } from "@/components/admin/ui"
import { PageForm } from "@/components/admin/catalog/content-ui"
import { isUuid } from "@/components/admin/catalog/params"

export const metadata = { title: "Edit page" }

const SYSTEM = ["about", "shipping-policy", "returns-policy", "privacy-policy", "terms-and-conditions"]

export default function EditStaticPage({ params }: PageProps<"/admin/content/pages/[id]">) {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Form params={params} /></Suspense>
    </div>
  )
}

async function Form({ params }: { params: PageProps<"/admin/content/pages/[id]">["params"] }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const supabase = await createClient()
  const { data } = await supabase.from("static_pages").select("id, slug, title, summary, body_markdown, seo_title, seo_description, is_published").eq("id", id).maybeSingle()
  if (!data) notFound()
  return (
    <>
      <PageHeader title={data.title} back={{ href: "/admin/content/pages", label: "Pages" }} />
      <PageForm initial={data} system={SYSTEM.includes(data.slug)} />
    </>
  )
}
