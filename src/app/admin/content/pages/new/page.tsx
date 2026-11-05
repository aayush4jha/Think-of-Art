import { PageHeader } from "@/components/admin/ui"
import { PageForm } from "@/components/admin/catalog/content-ui"

export const metadata = { title: "New page" }

export default function NewStaticPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="New page" back={{ href: "/admin/content/pages", label: "Pages" }} description="New pages need a public route to be added by a developer before they appear on the site." />
      <PageForm />
    </div>
  )
}
