import type { Metadata } from "next"
import { Suspense } from "react"
import { requireStaffPage } from "@/server/auth"
import { PageHeader } from "@/components/admin/ui"
import { CampaignForm } from "@/components/admin/sales/ops-forms"
import { saveCampaign } from "@/server/actions/admin/newsletter"

export const metadata: Metadata = { title: "New campaign" }

export default function NewCampaignPage() {
  return <Suspense><NewCampaign /></Suspense>
}

async function NewCampaign() {
  await requireStaffPage()
  return (
    <>
      <PageHeader back={{ href: "/admin/newsletter", label: "Newsletter" }} title="New campaign" />
      <CampaignForm action={saveCampaign} />
    </>
  )
}
