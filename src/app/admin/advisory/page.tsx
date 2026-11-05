import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { FilterBar, pageNumber, spValue } from "@/components/admin/sales/filter-bar"
import { requireAdvisorOrStaffPage } from "@/components/admin/sales/guards"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { formatDateTime, formatPrice } from "@/lib/format"
import type { Database } from "@/types/database"

export const metadata: Metadata = { title: "Art advisory" }
const STATUSES = ["new", "assigned", "in_progress", "responded", "closed"] as const

export default function AdvisoryPage(props: PageProps<"/admin/advisory">) {
  return <Suspense fallback={<AdminSkeleton rows={8} />}><Advisory {...props} /></Suspense>
}

async function Advisory({ searchParams }: PageProps<"/admin/advisory">) {
  const viewer = await requireAdvisorOrStaffPage()
  const sp = await searchParams
  const status = spValue(sp.status)
  const mine = spValue(sp.mine)
  const page = pageNumber(sp.page)
  const supabase = await createClient()
  let q = supabase.from("advisory_requests").select("id, name, email, room_type, budget_min_paise, budget_max_paise, status, assigned_to, created_at", { count: "exact" }).order("created_at", { ascending: false })
  if (status && (STATUSES as readonly string[]).includes(status)) q = q.eq("status", status as Database["public"]["Enums"]["advisory_status"])
  else if (!status) q = q.neq("status", "closed")
  if (mine === "1") q = q.eq("assigned_to", viewer.id)
  const { data, count } = await q.range((page - 1) * 25, page * 25 - 1)
  return (
    <>
      <PageHeader title="Art advisory" description="Personal shortlists for collectors' spaces. Closed requests are hidden unless you filter for them." />
      <FilterBar basePath="/admin/advisory" values={{ status, mine }} selects={[{ name: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: s.replace("_", " ") })) }]} toggles={[{ name: "mine", label: "Assigned to me" }]} />
      <AdminTable head={<tr><th>Requested by</th><th>Space</th><th>Budget</th><th>Status</th><th>Received</th></tr>} empty={(data ?? []).length === 0 ? <p className="p-6 text-center text-sm text-stone">No advisory requests.</p> : null}>
        {(data ?? []).map((r) => (
          <tr key={r.id}>
            <td><Link href={`/admin/advisory/${r.id}`} className="font-medium hover:underline">{r.name}</Link><p className="text-xs text-stone">{r.email}</p></td>
            <td className="text-sm">{r.room_type}</td>
            <td className="text-xs">{r.budget_min_paise != null || r.budget_max_paise != null ? `${formatPrice(r.budget_min_paise ?? 0)} – ${r.budget_max_paise ? formatPrice(r.budget_max_paise) : "open"}` : "—"}</td>
            <td><StatusBadge status={r.status} />{r.assigned_to === viewer.id && <span className="ml-2 text-xs text-stone">you</span>}</td>
            <td className="text-xs text-stone">{formatDateTime(r.created_at)}</td>
          </tr>
        ))}
      </AdminTable>
      <PaginationLinks page={page} pageCount={Math.ceil((count ?? 0) / 25)} sp={sp} basePath="/admin/advisory" />
    </>
  )
}
