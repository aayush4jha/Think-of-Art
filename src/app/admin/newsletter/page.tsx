import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { integrations } from "@/server/env"
import { AdminTable, PageHeader, StatCard, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { FilterBar, pageNumber, spValue } from "@/components/admin/sales/filter-bar"
import { ActionButton } from "@/components/admin/sales/action-button"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { Button } from "@/components/ui/button"
import { unsubscribeSubscriber } from "@/server/actions/admin/newsletter"
import { formatDate, formatDateTime, formatNumber } from "@/lib/format"

export const metadata: Metadata = { title: "Newsletter" }

export default function NewsletterPage(props: PageProps<"/admin/newsletter">) {
  return <Suspense fallback={<AdminSkeleton rows={8} />}><Newsletter {...props} /></Suspense>
}

async function Newsletter({ searchParams }: PageProps<"/admin/newsletter">) {
  await requireStaffPage()
  const sp = await searchParams
  const q = spValue(sp.q)
  const status = spValue(sp.status)
  const page = pageNumber(sp.page)
  const supabase = await createClient()
  let subs = supabase.from("newsletter_subscribers").select("id, email, status, source, subscribed_at, unsubscribed_at", { count: "exact" }).order("subscribed_at", { ascending: false })
  if (q) subs = subs.ilike("email", `%${q.replace(/[%,]/g, "")}%`)
  if (status === "subscribed" || status === "unsubscribed") subs = subs.eq("status", status)
  const [{ data, count }, { count: active }, { data: campaigns }] = await Promise.all([
    subs.range((page - 1) * 25, page * 25 - 1),
    supabase.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("status", "subscribed"),
    supabase.from("newsletter_campaigns").select("id, subject, status, recipient_count, sent_count, sent_at, created_at").order("created_at", { ascending: false }).limit(10),
  ])
  return (
    <>
      <PageHeader title="Newsletter" actions={<Button asChild size="sm"><Link href="/admin/newsletter/campaigns/new"><Plus className="size-4" /> New campaign</Link></Button>} />
      {!integrations.email && <p className="mb-5 border border-warning/40 bg-warning/10 px-4 py-3 text-sm">No email provider is configured (RESEND_API_KEY). Campaigns can be drafted, but sending will record every email as skipped.</p>}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Subscribed" value={formatNumber(active ?? 0)} />
        <StatCard label="Campaigns" value={formatNumber((campaigns ?? []).length)} />
        <StatCard label="Last sent" value={(campaigns ?? []).find((c) => c.sent_at) ? formatDate((campaigns ?? []).find((c) => c.sent_at)!.sent_at) : "—"} />
      </div>
      <h2 className="mb-2 text-sm font-medium">Campaigns</h2>
      <AdminTable head={<tr><th>Subject</th><th>Status</th><th className="text-right">Accepted / recipients</th><th>Sent</th></tr>} empty={(campaigns ?? []).length === 0 ? <p className="p-4 text-sm text-stone">No campaigns yet.</p> : null}>
        {(campaigns ?? []).map((c) => (
          <tr key={c.id}>
            <td><Link href={`/admin/newsletter/campaigns/${c.id}`} className="font-medium hover:underline">{c.subject}</Link></td>
            <td><StatusBadge status={c.status} /></td>
            <td className="text-right tabular-nums">{c.status === "draft" ? "—" : `${c.sent_count} / ${c.recipient_count}`}</td>
            <td className="text-xs text-stone">{c.sent_at ? formatDateTime(c.sent_at) : "—"}</td>
          </tr>
        ))}
      </AdminTable>
      <h2 className="mt-8 mb-2 text-sm font-medium">Subscribers</h2>
      <FilterBar basePath="/admin/newsletter" values={{ q, status }} search={{ name: "q", placeholder: "Search email" }} selects={[{ name: "status", label: "Status", options: [{ value: "subscribed", label: "Subscribed" }, { value: "unsubscribed", label: "Unsubscribed" }] }]} exportHref={`/api/admin/export/subscribers${status ? `?status=${status}` : ""}`} />
      <AdminTable head={<tr><th>Email</th><th>Source</th><th>Status</th><th>Subscribed</th><th /></tr>} empty={(data ?? []).length === 0 ? <p className="p-4 text-sm text-stone">No subscribers match.</p> : null}>
        {(data ?? []).map((s) => (
          <tr key={s.id}>
            <td className="text-sm">{s.email}</td>
            <td className="text-xs text-stone">{s.source ?? "—"}</td>
            <td><StatusBadge status={s.status} /></td>
            <td className="text-xs text-stone">{formatDate(s.subscribed_at)}{s.unsubscribed_at && ` · left ${formatDate(s.unsubscribed_at)}`}</td>
            <td className="text-right">{s.status === "subscribed" && <ActionButton action={unsubscribeSubscriber.bind(null, s.id)} label="Unsubscribe" size="xs" confirm={{ title: `Unsubscribe ${s.email}?`, description: "They will stop receiving newsletters." }} />}</td>
          </tr>
        ))}
      </AdminTable>
      <PaginationLinks page={page} pageCount={Math.ceil((count ?? 0) / 25)} sp={sp} basePath="/admin/newsletter" />
    </>
  )
}
