import { PageHeader } from "@/components/admin/ui"
import { CsvImport } from "@/components/admin/catalog/csv-import"

export const metadata = { title: "Import artworks" }

export default function ImportPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Import artworks" back={{ href: "/admin/artworks", label: "Artworks" }} description="Bulk-create draft listings from a spreadsheet." />
      <CsvImport />
    </div>
  )
}
