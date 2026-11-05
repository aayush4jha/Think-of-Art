import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ExternalLink } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/admin/ui"
import { CollectionForm, type CollectionValue } from "@/components/admin/catalog/collection-form"
import { collectionFormOptions } from "@/components/admin/catalog/collection-options"
import { isUuid } from "@/components/admin/catalog/params"

export const metadata = { title: "Collection" }

export default function CollectionPage({ params }: PageProps<"/admin/collections/[id]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Content params={params} /></Suspense>
    </div>
  )
}

async function Content({ params }: { params: PageProps<"/admin/collections/[id]">["params"] }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const supabase = await createClient()
  const [{ data: c }, { data: members }, opts] = await Promise.all([
    supabase.from("collections").select("*").eq("id", id).maybeSingle(),
    supabase.from("collection_artworks").select("sort_order, artwork:artworks(id, title, status, images:artwork_images(url, is_primary))").eq("collection_id", id).order("sort_order"),
    collectionFormOptions(),
  ])
  if (!c) notFound()
  const picked = (members ?? []).filter((m) => m.artwork).map((m) => ({
    id: m.artwork!.id, title: m.artwork!.title, status: m.artwork!.status,
    image: m.artwork!.images.find((i) => i.is_primary)?.url ?? m.artwork!.images[0]?.url ?? null,
  }))
  return (
    <>
      <PageHeader title={c.title} back={{ href: "/admin/collections", label: "Collections" }} actions={c.is_active ? <Button asChild variant="outline" size="sm"><Link href={`/collections/${c.slug}`} target="_blank">View live <ExternalLink /></Link></Button> : undefined} />
      <CollectionForm initial={{ ...c, rules: (c.rules ?? {}) as CollectionValue["rules"] }} picked={picked} categories={opts.categories} terms={opts.terms} />
    </>
  )
}
