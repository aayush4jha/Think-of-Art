import { Suspense } from "react"
import { PageHeader } from "@/components/admin/ui"
import { AdminArtworkEditor } from "@/components/admin/catalog/artwork-editor-client"
import { getArtworkFormOptions } from "@/server/queries/editor"
import { requireStaffPage } from "@/server/auth"

export const metadata = { title: "New artwork" }

export default function NewArtworkPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="New artwork" back={{ href: "/admin/artworks", label: "Artworks" }} description="Add a new artwork. Save it as a draft, or publish it straight away." />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}>
        <Editor />
      </Suspense>
    </div>
  )
}

async function Editor() {
  await requireStaffPage()
  return <AdminArtworkEditor options={await getArtworkFormOptions()} />
}
