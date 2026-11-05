import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { integrations } from "@/server/env"
import { PageHeader, StatCard, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { ActionButton } from "@/components/admin/sales/action-button"
import { CampaignForm } from "@/components/admin/sales/ops-forms"
import { Markdown } from "@/components/common/markdown"
import { saveCampaign, sendCampaign } from "@/server/actions/admin/newsletter"
import { formatDateTime } from "@/lib/format"

export const metadata: Metadata = { title: "Campaign" }

export default function CampaignPage(props: PageProps<"/admin/newsletter/campaigns/[id]">) {
  return <Suspense fallback={<AdminSkeleton />}><Campaign {...props} /></Suspense>
}

async function Campaign({ params }: PageProps<"/admin/newsletter/campaigns/[id]">) {
  await requireStaffPage()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const [{ data: c }, { count: subscribers }, { data: log }] = await Promise.all([
    supabase.from("newsletter_campaigns").select("*").eq("id", id).maybeSingle(),
    supabase.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("status", "subscribed"),
    supabase.from("email_log").select("status").eq("related_type", "newsletter_campaign").eq("related_id", id),
  ])
  if (!c) notFound()
  const editable = c.status === "draft" || c.status === "failed"
  const counts = (log ?? []).reduce((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {} as Record<string, number>)
  return (
    <>
      <PageHeader
        back={{ href: "/admin/newsletter", label: "Newsletter" }}
        title={c.subject}
        description={c.sent_at ? `Sent ${formatDateTime(c.sent_at)}` : `Created ${formatDateTime(c.created_at)}`}
        actions={
          <>
            <StatusBadge status={c.status} className="h-9 px-3" />
            {editable && (
              <ActionButton
                action={sendCampaign.bind(null, c.id)}
                label={`Send to ${subscribers ?? 0} subscribers`}
                variant="default"
                confirm={{ title: "Send this campaign now?", description: `It goes to ${subscribers ?? 0} subscribed addresses and can't be recalled.${integrations.email ? "" : " No email provider is configured, so every email will be recorded as skipped."}`, confirmLabel: "Send now" }}
              />
            )}
          </>
        }
      />
      {c.status !== "draft" && (
        <div className="mb-6 grid gap-3 sm:grid-cols-4">
          <StatCard label="Recipients" value={c.recipient_count} />
          <StatCard label="Accepted by provider" value={counts.sent ?? 0} />
          <StatCard label="Skipped (no provider)" value={counts.skipped ?? 0} tone={(counts.skipped ?? 0) > 0 ? "warning" : "default"} />
          <StatCard label="Failed" value={counts.failed ?? 0} tone={(counts.failed ?? 0) > 0 ? "danger" : "default"} />
        </div>
      )}
      {editable ? (
        <CampaignForm action={saveCampaign} campaign={c} />
      ) : (
        <div className="max-w-2xl border border-hairline bg-paper p-6"><Markdown>{c.body_markdown}</Markdown></div>
      )}
    </>
  )
}
