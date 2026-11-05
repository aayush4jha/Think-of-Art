import Link from "next/link"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { Empty, ListToolbar } from "@/components/admin/catalog/common"
import { ilikeTerm, listParams } from "@/components/admin/catalog/params"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { formatDateTime } from "@/lib/format"
import type { RawSearchParams } from "@/lib/catalog-params"
import { cn } from "@/lib/utils"

export const metadata = { title: "Audit & email logs" }

export default function LogsPage({ searchParams }: PageProps<"/admin/logs">) {
  return (
    <>
      <PageHeader title="Audit & email logs" description="A record of sensitive admin actions and every transactional email attempt." />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Content searchParams={searchParams} /></Suspense>
    </>
  )
}

async function Content({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams
  const tab = sp.tab === "email" ? "email" : "audit"
  return (
    <>
      <div className="mb-5 flex gap-1 border-b border-hairline">
        {[["audit", "Audit log"], ["email", "Email log"]].map(([k, l]) => (
          <Link key={k} href={k === "audit" ? "/admin/logs" : "/admin/logs?tab=email"} className={cn("-mb-px border-b-2 px-3 py-2.5 text-sm", tab === k ? "border-ink font-medium" : "border-transparent text-stone hover:text-ink")}>{l}</Link>
        ))}
      </div>
      {tab === "audit" ? <Audit sp={sp} /> : <Emails sp={sp} />}
    </>
  )
}

async function Audit({ sp }: { sp: RawSearchParams }) {
  const { str, page, from, to, pageSize } = listParams(sp, 50)
  const supabase = await createClient()
  let q = supabase.from("admin_audit_logs").select("id, actor_email, action, entity_type, entity_id, summary, ip_address, created_at", { count: "exact" })
  if (str("entity")) q = q.eq("entity_type", str("entity")!)
  if (str("q")) q = q.or(`action.ilike.${ilikeTerm(str("q")!)},actor_email.ilike.${ilikeTerm(str("q")!)},summary.ilike.${ilikeTerm(str("q")!)}`)
  const { data, count } = await q.order("created_at", { ascending: false }).range(from, to)
  const entities = ["artwork", "category", "collection", "review", "order", "refund", "coupon", "user", "platform_settings", "blog_post", "homepage_banner"]
  return (
    <>
      <ListToolbar searchPlaceholder="Search action, actor or summary" filters={[{ name: "entity", label: "Entity", options: entities.map((e) => ({ value: e, label: e.replace(/_/g, " ") })) }]} />
      <AdminTable head={<tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Summary</th><th>IP</th></tr>} empty={(data ?? []).length === 0 ? <Empty>No entries.</Empty> : undefined}>
        {(data ?? []).map((l) => (
          <tr key={l.id}>
            <td className="whitespace-nowrap text-xs text-stone">{formatDateTime(l.created_at)}</td>
            <td className="text-xs">{l.actor_email ?? "system"}</td>
            <td className="font-mono text-xs">{l.action}</td>
            <td className="text-xs text-stone">{l.entity_type}{l.entity_id ? ` · ${l.entity_id.slice(0, 8)}` : ""}</td>
            <td className="max-w-xs truncate text-xs">{l.summary}</td>
            <td className="text-xs text-stone">{l.ip_address}</td>
          </tr>
        ))}
      </AdminTable>
      <PaginationLinks page={page} pageCount={Math.ceil((count ?? 0) / pageSize)} sp={sp} basePath="/admin/logs" />
    </>
  )
}

async function Emails({ sp }: { sp: RawSearchParams }) {
  const { str, page, from, to, pageSize } = listParams(sp, 50)
  const supabase = await createClient()
  let q = supabase.from("email_log").select("id, to_email, template, subject, status, provider, error, created_at", { count: "exact" })
  const status = str("status")
  if (status === "sent" || status === "failed" || status === "skipped") q = q.eq("status", status)
  if (str("template")) q = q.eq("template", str("template")!)
  if (str("q")) q = q.or(`to_email.ilike.${ilikeTerm(str("q")!)},subject.ilike.${ilikeTerm(str("q")!)}`)
  const { data, count } = await q.order("created_at", { ascending: false }).range(from, to)
  const templates = ["order_confirmation", "order_shipped", "order_delivered", "order_cancelled", "refund_initiated", "refund_completed", "payment_failed", "welcome", "admin_new_order", "admin_low_stock", "inquiry_received", "advisory_received", "advisory_response", "support_reply", "newsletter"]
  return (
    <>
      <p className="mb-3 text-xs text-stone">“Skipped” means no email provider was configured, so the message was recorded but not delivered.</p>
      <ListToolbar
        searchPlaceholder="Search recipient or subject"
        filters={[
          { name: "status", label: "Status", options: [{ value: "sent", label: "Sent" }, { value: "failed", label: "Failed" }, { value: "skipped", label: "Skipped" }] },
          { name: "template", label: "Template", options: templates.map((t) => ({ value: t, label: t.replace(/_/g, " ") })) },
        ]}
      />
      <AdminTable head={<tr><th>When</th><th>To</th><th>Template</th><th>Subject</th><th>Status</th></tr>} empty={(data ?? []).length === 0 ? <Empty>No emails.</Empty> : undefined}>
        {(data ?? []).map((e) => (
          <tr key={e.id}>
            <td className="whitespace-nowrap text-xs text-stone">{formatDateTime(e.created_at)}</td>
            <td className="text-xs">{e.to_email}</td>
            <td className="font-mono text-xs">{e.template}</td>
            <td className="max-w-xs truncate text-xs">{e.subject}{e.error && e.status === "failed" && <span className="block text-destructive">{e.error}</span>}</td>
            <td><StatusBadge status={e.status} /></td>
          </tr>
        ))}
      </AdminTable>
      <PaginationLinks page={page} pageCount={Math.ceil((count ?? 0) / pageSize)} sp={sp} basePath="/admin/logs" />
    </>
  )
}
