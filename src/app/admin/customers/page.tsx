import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { FilterBar, pageNumber, spValue } from "@/components/admin/sales/filter-bar"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { formatDate, formatNumber, formatPrice } from "@/lib/format"

export const metadata: Metadata = { title: "Customers" }
const PER_PAGE = 25

export default function CustomersPage(props: PageProps<"/admin/customers">) {
  return <Suspense fallback={<AdminSkeleton rows={10} />}><Customers {...props} /></Suspense>
}

async function Customers({ searchParams }: PageProps<"/admin/customers">) {
  await requireStaffPage()
  const sp = await searchParams
  const q = spValue(sp.q)
  const filter = ["buyers", "repeat", "blocked", "new"].includes(spValue(sp.filter) ?? "") ? spValue(sp.filter)! : "all"
  const page = pageNumber(sp.page)
  const supabase = await createClient()
  const { data } = await supabase.rpc("admin_customers", { p_query: q, p_filter: filter, p_limit: PER_PAGE, p_offset: (page - 1) * PER_PAGE })
  const total = Number(data?.[0]?.total_count ?? 0)
  const qs = new URLSearchParams({ ...(q ? { q } : {}), filter }).toString()

  return (
    <>
      <PageHeader title="Customers" description={`${formatNumber(total)} customer${total === 1 ? "" : "s"}`} />
      <FilterBar
        basePath="/admin/customers"
        values={{ q, filter: filter === "all" ? undefined : filter }}
        search={{ name: "q", placeholder: "Name, email or phone" }}
        selects={[{ name: "filter", label: "Segment", options: [{ value: "buyers", label: "Has ordered" }, { value: "repeat", label: "Repeat buyers" }, { value: "new", label: "Joined in last 30 days" }, { value: "blocked", label: "Blocked" }] }]}
        exportHref={`/api/admin/export/customers?${qs}`}
      />
      <AdminTable head={<tr><th>Customer</th><th>Joined</th><th className="text-right">Orders</th><th className="text-right">Lifetime value</th><th>Last order</th><th /></tr>} empty={(data ?? []).length === 0 ? <p className="p-6 text-center text-sm text-stone">No customers match.</p> : null}>
        {(data ?? []).map((c) => (
          <tr key={c.id} className="hover:bg-muted/30">
            <td><Link href={`/admin/customers/${c.id}`} className="font-medium hover:underline">{c.full_name ?? "—"}</Link><p className="text-xs text-stone">{c.email}{c.phone ? ` · ${c.phone}` : ""}</p></td>
            <td className="text-xs text-stone">{formatDate(c.created_at)}</td>
            <td className="text-right tabular-nums">{c.order_count}</td>
            <td className="text-right tabular-nums">{formatPrice(Number(c.lifetime_paise))}</td>
            <td className="text-xs text-stone">{c.last_order_at ? formatDate(c.last_order_at) : "—"}</td>
            <td>{c.is_blocked && <StatusBadge status="rejected" label="Blocked" />}</td>
          </tr>
        ))}
      </AdminTable>
      <PaginationLinks page={page} pageCount={Math.ceil(total / PER_PAGE)} sp={sp} basePath="/admin/customers" />
    </>
  )
}
