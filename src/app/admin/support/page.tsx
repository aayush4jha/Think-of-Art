import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { FilterBar, pageNumber, spValue } from "@/components/admin/sales/filter-bar"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { formatDateTime } from "@/lib/format"
import type { Database } from "@/types/database"

export const metadata: Metadata = { title: "Support tickets" }
const STATUSES = ["open", "awaiting_customer", "resolved", "closed"] as const

export default function SupportPage(props: PageProps<"/admin/support">) {
  return <Suspense fallback={<AdminSkeleton rows={8} />}><Support {...props} /></Suspense>
}

async function Support({ searchParams }: PageProps<"/admin/support">) {
  await requireStaffPage()
  const sp = await searchParams
  const status = spValue(sp.status)
  const page = pageNumber(sp.page)
  const supabase = await createClient()
  let q = supabase.from("support_tickets").select("id, subject, category, status, last_message_at, user_id, order:orders(order_number)", { count: "exact" }).order("last_message_at", { ascending: false })
  if (status && (STATUSES as readonly string[]).includes(status)) q = q.eq("status", status as Database["public"]["Enums"]["ticket_status"])
  const { data, count } = await q.range((page - 1) * 25, page * 25 - 1)
  const ids = [...new Set((data ?? []).map((t) => t.user_id))]
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, full_name, email").in("id", ids) : { data: [] }
  return (
    <>
      <PageHeader title="Support tickets" description="Customer requests raised from their account." />
      <FilterBar basePath="/admin/support" values={{ status }} selects={[{ name: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: s.replace("_", " ") })) }]} />
      <AdminTable head={<tr><th>Subject</th><th>Customer</th><th>Category</th><th>Status</th><th>Last activity</th></tr>} empty={(data ?? []).length === 0 ? <p className="p-6 text-center text-sm text-stone">No tickets.</p> : null}>
        {(data ?? []).map((t) => {
          const p = people?.find((x) => x.id === t.user_id)
          return (
            <tr key={t.id}>
              <td><Link href={`/admin/support/${t.id}`} className="font-medium hover:underline">{t.subject}</Link>{t.order && <p className="text-xs text-stone">Order {t.order.order_number}</p>}</td>
              <td className="text-sm">{p?.full_name ?? "—"}<p className="text-xs text-stone">{p?.email}</p></td>
              <td className="text-xs capitalize">{t.category}</td>
              <td><StatusBadge status={t.status} /></td>
              <td className="text-xs text-stone">{formatDateTime(t.last_message_at)}</td>
            </tr>
          )
        })}
      </AdminTable>
      <PaginationLinks page={page} pageCount={Math.ceil((count ?? 0) / 25)} sp={sp} basePath="/admin/support" />
    </>
  )
}
