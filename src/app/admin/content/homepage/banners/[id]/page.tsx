import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { PageHeader } from "@/components/admin/ui"
import { BannerForm, type BannerValue } from "@/components/admin/catalog/content-ui"
import { isUuid } from "@/components/admin/catalog/params"

export const metadata = { title: "Edit banner" }

export default function EditBannerPage({ params }: PageProps<"/admin/content/homepage/banners/[id]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Edit banner" back={{ href: "/admin/content/homepage", label: "Homepage" }} />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Form params={params} /></Suspense>
    </div>
  )
}

async function Form({ params }: { params: PageProps<"/admin/content/homepage/banners/[id]">["params"] }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const supabase = await createClient()
  const { data } = await supabase.from("homepage_banners").select("*").eq("id", id).maybeSingle()
  if (!data) notFound()
  return <BannerForm initial={data as BannerValue} />
}
