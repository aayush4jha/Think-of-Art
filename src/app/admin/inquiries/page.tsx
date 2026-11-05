import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { FilterBar, pageNumber, spValue } from "@/components/admin/sales/filter-bar"
import { requireAdvisorOrStaffPage } from "@/components/admin/sales/guards"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { formatDateTime } from "@/lib/format"
import type { Database } from "@/types/database"

export const metadata: Metadata = { title: "Inquiries" }

export default function InquiriesPage(props: PageProps<"/admin/inquiries">) {
  return <Suspense fallback={<AdminSkeleton rows={8} />}><Inquiries {...props} /></Suspense>
}

async function Inquiries({ searchParams }: PageProps<"/admin/inquiries">) {
  await requireAdvisorOrStaffPage()
  const sp = await searchParams
  const status = spValue(sp.status)
  const type = spValue(sp.type)
  const page = pageNumber(sp.page)
  const supabase = await createClient()
  let q = supabase.from("inquiries").select("id, type, name, email, subject, status, created_at, artwork:artworks(title)", { count: "exact" }).order("created_at", { ascending: false })
  if (status && ["new", "in_progress", "closed"].includes(status)) q = q.eq("status", status as Database["public"]["Enums"]["inquiry_status"])
  if (type && ["contact", "artwork", "advisor"].includes(type)) q = q.eq("type", type as Database["public"]["Enums"]["inquiry_type"])
  const { data, count } = await q.range((page - 1) * 25, page * 25 - 1)
  return (
    <>
      <PageHeader title="Inquiries" description="Contact form messages, artwork questions and advisor requests." />
      <FilterBar basePath="/admin/inquiries" values={{ status, type }} selects={[{ name: "status", label: "Status", options: [{ value: "new", label: "New" }, { value: "in_progress", label: "In progress" }, { value: "closed", label: "Closed" }] }, { name: "type", label: "Type", options: [{ value: "contact", label: "Contact" }, { value: "artwork", label: "Artwork" }, { value: "advisor", label: "Advisor" }] }]} />
      <AdminTable head={<tr><th>From</th><th>Subject</th><th>Type</th><th>Status</th><th>Received</th></tr>} empty={(data ?? []).length === 0 ? <p className="p-6 text-center text-sm text-stone">No inquiries.</p> : null}>
        {(data ?? []).map((q2) => (
          <tr key={q2.id}>
            <td><Link href={`/admin/inquiries/${q2.id}`} className="font-medium hover:underline">{q2.name}</Link><p className="text-xs text-stone">{q2.email}</p></td>
            <td className="text-sm">{q2.subject ?? "—"}{q2.artwork && <p className="text-xs text-stone">{q2.artwork.title}</p>}</td>
            <td className="text-xs capitalize">{q2.type}</td>
            <td><StatusBadge status={q2.status} /></td>
            <td className="text-xs text-stone">{formatDateTime(q2.created_at)}</td>
          </tr>
        ))}
      </AdminTable>
      <PaginationLinks page={page} pageCount={Math.ceil((count ?? 0) / 25)} sp={sp} basePath="/admin/inquiries" />
    </>
  )
}
