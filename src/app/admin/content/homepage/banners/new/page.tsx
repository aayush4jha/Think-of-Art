import { PageHeader } from "@/components/admin/ui"
import { BannerForm } from "@/components/admin/catalog/content-ui"

export const metadata = { title: "New banner" }

export default function NewBannerPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="New banner" back={{ href: "/admin/content/homepage", label: "Homepage" }} />
      <BannerForm />
    </div>
  )
}
