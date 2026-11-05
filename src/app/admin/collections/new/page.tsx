import { Suspense } from "react"
import { PageHeader } from "@/components/admin/ui"
import { CollectionForm } from "@/components/admin/catalog/collection-form"
import { collectionFormOptions } from "@/components/admin/catalog/collection-options"

export const metadata = { title: "New collection" }

export default function NewCollectionPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="New collection" back={{ href: "/admin/collections", label: "Collections" }} />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Form /></Suspense>
    </div>
  )
}

async function Form() {
  const opts = await collectionFormOptions()
  return <CollectionForm categories={opts.categories} terms={opts.terms} />
}
