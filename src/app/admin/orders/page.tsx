import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { AlertTriangle } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { FilterBar, pageNumber, spValue } from "@/components/admin/sales/filter-bar"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants"
import { formatDateTime, formatNumber, formatPrice } from "@/lib/format"
import type { Database } from "@/types/database"

export const metadata: Metadata = { title: "Orders" }
const PER_PAGE = 25

type E = Database["public"]["Enums"]

export default function OrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <Suspense fallback={<AdminSkeleton rows={10} />}>
      <Orders {...props} />
    </Suspense>
  )
}

async function Orders({ searchParams }: PageProps<"/admin/orders">) {
  await requireStaffPage()
  const sp = await searchParams
  const f = {
    q: spValue(sp.q),
    status: spValue(sp.status),
    payment: spValue(sp.payment),
    method: spValue(sp.method),
    from: spValue(sp.from),
    to: spValue(sp.to),
    attention: spValue(sp.attention),
  }
  const page = pageNumber(sp.page)
  const supabase = await createClient()
  let q = supabase
    .from("orders")
    .select("id, order_number, customer_name, email, status, payment_status, payment_method, total_paise, created_at, needs_attention, order_items(count)", { count: "exact" })
    .order("created_at", { ascending: false })
  if (f.q) {
    const term = f.q.replace(/[%,()"]/g, "")
    q = q.or(`order_number.ilike.%${term}%,email.ilike.%${term}%,customer_name.ilike.%${term}%,phone.ilike.%${term}%`)
  }
  if (f.status && f.status in ORDER_STATUS_LABELS) q = q.eq("status", f.status as E["order_status"])
  if (f.payment && f.payment in PAYMENT_STATUS_LABELS) q = q.eq("payment_status", f.payment as E["payment_status"])
  if (f.method && f.method in PAYMENT_METHOD_LABELS) q = q.eq("payment_method", f.method as E["payment_method"])
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) q = q.gte("created_at", `${f.from}T00:00:00Z`)
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) q = q.lte("created_at", `${f.to}T23:59:59Z`)
  if (f.attention === "1") q = q.eq("needs_attention", true)
  const { data, count } = await q.range((page - 1) * PER_PAGE, page * PER_PAGE - 1)
  const total = count ?? 0
  const exportQs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString()

  return (
    <>
      <PageHeader title="Orders" description={`${formatNumber(total)} order${total === 1 ? "" : "s"} match`} />
      <FilterBar
        basePath="/admin/orders"
        values={f}
        search={{ name: "q", placeholder: "Order number, name, email or phone" }}
        selects={[
          { name: "status", label: "Order status", options: Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label })) },
          { name: "payment", label: "Payment", options: Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => ({ value, label })) },
          { name: "method", label: "Method", options: Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label })) },
        ]}
        dates
        toggles={[{ name: "attention", label: "Needs attention" }]}
        exportHref={`/api/admin/export/orders${exportQs ? `?${exportQs}` : ""}`}
      />
      <AdminTable
        head={<tr><th>Order</th><th>Customer</th><th>Status</th><th>Payment</th><th>Placed</th><th className="text-right">Total</th></tr>}
        empty={(data ?? []).length === 0 ? <p className="p-6 text-center text-sm text-stone">No orders match these filters.</p> : null}
      >
        {(data ?? []).map((o) => (
          <tr key={o.id} className="hover:bg-muted/30">
            <td>
              <Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline underline-offset-4">{o.order_number}</Link>
              {o.needs_attention && <AlertTriangle className="ml-1.5 inline size-3.5 text-destructive" aria-label="Needs attention" />}
              <p className="text-xs text-stone">{(o.order_items as unknown as { count: number }[])[0]?.count ?? 0} item(s)</p>
            </td>
            <td><span className="font-medium">{o.customer_name}</span><p className="text-xs text-stone">{o.email}</p></td>
            <td><StatusBadge status={o.status} label={ORDER_STATUS_LABELS[o.status]} /></td>
            <td>
              <StatusBadge status={o.payment_status} label={PAYMENT_STATUS_LABELS[o.payment_status]} />
              <p className="mt-1 text-xs text-stone">{PAYMENT_METHOD_LABELS[o.payment_method]}{o.payment_method === "test" && " · TEST"}</p>
            </td>
            <td className="text-xs text-stone">{formatDateTime(o.created_at)}</td>
            <td className="text-right font-medium tabular-nums">{formatPrice(o.total_paise)}</td>
          </tr>
        ))}
      </AdminTable>
      <PaginationLinks page={page} pageCount={Math.ceil(total / PER_PAGE)} sp={sp} basePath="/admin/orders" />
    </>
  )
}
