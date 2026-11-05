import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { AlertTriangle, Clock, IndianRupee, Package, ShoppingCart, Sparkles, Star, Users } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { getViewer } from "@/server/auth"
import { AdminTable, PageHeader, StatCard, StatusBadge } from "@/components/admin/ui"
import { RangeBar } from "@/components/admin/sales/range-bar"
import { bucketLabel, parseRange, previousPeriod } from "@/components/admin/sales/range"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { CompactTable } from "@/components/admin/sales/compact-table"
import { TimeBarChart, TimeLineChart } from "@/components/admin/sales/charts"
import { formatDateTime, formatNumber, formatPrice } from "@/lib/format"
import { PAYMENT_METHOD_LABELS } from "@/lib/constants"
import { redirect } from "next/navigation"

export const metadata: Metadata = { title: "Dashboard" }

type Overview = Record<string, number>

function delta(cur: number, prev: number) {
  if (!prev) return cur ? "New this period" : "No change"
  const pct = ((cur - prev) / prev) * 100
  return `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct).toFixed(0)}% vs previous period`
}

export default function DashboardPage(props: PageProps<"/admin">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Dashboard {...props} />
    </Suspense>
  )
}

async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const viewer = await getViewer()
  if (viewer && !viewer.isStaff) redirect("/admin/advisory")
  const range = await parseRange(await searchParams)
  const prev = previousPeriod(range)
  const supabase = await createClient()
  const from = range.from.toISOString()
  const to = range.to.toISOString()

  const [overview, previous, series, topArt, categorySales, payments, customers, lowStock, attention] = await Promise.all([
    supabase.rpc("admin_overview", { p_from: from, p_to: to }),
    supabase.rpc("admin_overview", { p_from: prev.from.toISOString(), p_to: prev.to.toISOString() }),
    supabase.rpc("admin_sales_series", { p_from: from, p_to: to, p_grain: range.grain }),
    supabase.rpc("admin_top_artworks", { p_from: from, p_to: to, p_limit: 6 }),
    supabase.rpc("admin_category_sales", { p_from: from, p_to: to }),
    supabase.from("payments").select("id, provider, status, method, amount_paise, created_at, order:orders(id, order_number, customer_name)").order("created_at", { ascending: false }).limit(8),
    supabase.from("profiles").select("id, full_name, email, created_at").order("created_at", { ascending: false }).limit(6),
    supabase.from("artworks").select("id, title, stock_quantity, low_stock_threshold, edition_type").eq("status", "published").neq("edition_type", "original").lte("stock_quantity", 10).order("stock_quantity").limit(30),
    supabase.from("orders").select("id, order_number, customer_name, attention_reason, total_paise").eq("needs_attention", true).order("created_at", { ascending: false }).limit(5),
  ])
  const o = (overview.data ?? {}) as Overview
  const p = (previous.data ?? {}) as Overview
  const points = (series.data ?? []).map((r) => ({ bucket: r.bucket, revenue: Number(r.revenue_paise), orders: Number(r.orders) }))
  const low = (lowStock.data ?? []).filter((a) => a.stock_quantity <= a.low_stock_threshold).slice(0, 6)

  const queues = [
    { label: "Orders needing attention", n: o.needs_attention, href: "/admin/orders?attention=1", icon: AlertTriangle, tone: "danger" as const },
    { label: "Orders to fulfil", n: o.pending_orders, href: "/admin/orders?status=confirmed", icon: Package },
    { label: "Awaiting payment", n: o.awaiting_payment, href: "/admin/orders?status=pending_payment", icon: Clock },
    { label: "Reviews to moderate", n: o.reviews_pending, href: "/admin/reviews?status=pending", icon: Star },
    { label: "Open advisory requests", n: o.advisory_open, href: "/admin/advisory", icon: Sparkles },
  ]

  return (
    <>
      <PageHeader title="Dashboard" description={`Sales and operations for ${range.label.toLowerCase()}. Revenue counts paid orders, net of refunds.`} />
      <RangeBar basePath="/admin" range={range} />

      <section aria-label="Key figures" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue" value={formatPrice(o.revenue_paise ?? 0)} hint={delta(o.revenue_paise ?? 0, p.revenue_paise ?? 0)} icon={IndianRupee} href={`/admin/reports?range=${range.preset}`} />
        <StatCard label="Orders" value={formatNumber(o.orders ?? 0)} hint={delta(o.orders ?? 0, p.orders ?? 0)} icon={ShoppingCart} href="/admin/orders" />
        <StatCard label="Average order value" value={formatPrice(o.avg_order_value_paise ?? 0)} hint={`${formatNumber(o.paid_orders ?? 0)} paid orders`} />
        <StatCard label="New customers" value={formatNumber(o.customers_new ?? 0)} hint={`${formatNumber(o.customers_total ?? 0)} customers in total`} icon={Users} href="/admin/customers?filter=new" />
        <StatCard label="Published artworks" value={formatNumber(o.artworks_published ?? 0)} hint={`${formatNumber(o.artworks_total ?? 0)} in catalogue · ${formatNumber(o.sold_out ?? 0)} sold out`} href="/admin/artworks" />
        <StatCard label="Reviews to moderate" value={formatNumber(o.reviews_pending ?? 0)} href="/admin/reviews?status=pending" />
        <StatCard label="Fulfilment" value={`${formatNumber(o.pending_orders ?? 0)} to ship`} hint={`${formatNumber(o.in_transit_orders ?? 0)} in transit · ${formatNumber(o.completed_orders ?? 0)} delivered`} href="/admin/orders?status=confirmed" />
        <StatCard label="Cancelled & returned" value={formatNumber(o.cancelled_orders ?? 0)} hint={`${formatNumber(o.low_stock ?? 0)} editions low on stock`} tone={(o.low_stock ?? 0) > 0 ? "warning" : "default"} />
      </section>

      <section className="mt-6 grid gap-4 xl:grid-cols-2">
        <div className="border border-hairline bg-white p-5">
          <h2 className="text-sm font-medium">Revenue by {range.grain}</h2>
          <p className="mb-3 text-xs text-stone">Paid orders, net of refunds</p>
          <TimeBarChart data={points.map((x) => ({ label: bucketLabel(x.bucket, range.grain), value: x.revenue }))} kind="money" name="Revenue" />
        </div>
        <div className="border border-hairline bg-white p-5">
          <h2 className="text-sm font-medium">Orders by {range.grain}</h2>
          <p className="mb-3 text-xs text-stone">Placed orders, excluding unpaid and expired</p>
          <TimeLineChart data={points.map((x) => ({ label: bucketLabel(x.bucket, range.grain), value: x.orders }))} kind="count" name="Orders" />
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="border border-hairline bg-white p-5 lg:col-span-1">
          <h2 className="mb-3 text-sm font-medium">Needs your attention</h2>
          <ul className="divide-y divide-hairline">
            {queues.map((q) => (
              <li key={q.label}>
                <Link href={q.href} className="flex items-center gap-3 py-2.5 text-sm hover:underline underline-offset-4">
                  <q.icon className="size-4 text-stone" strokeWidth={1.6} />
                  <span className="flex-1">{q.label}</span>
                  <span className={q.n > 0 && q.tone === "danger" ? "font-semibold text-destructive tabular-nums" : "tabular-nums"}>{formatNumber(q.n ?? 0)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {(attention.data ?? []).length > 0 && (
            <div className="mt-4 border-t border-hairline pt-4">
              <p className="mb-2 text-xs font-medium text-destructive">Flagged orders</p>
              <ul className="space-y-2 text-xs">
                {attention.data!.map((a) => (
                  <li key={a.id}><Link href={`/admin/orders/${a.id}`} className="font-medium hover:underline">{a.order_number}</Link> <span className="text-stone">— {a.attention_reason}</span></li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h2 className="mb-2 text-sm font-medium">Bestselling artworks</h2>
              <CompactTable head={<tr><th>Artwork</th><th className="text-right">Units</th><th className="text-right">Revenue</th></tr>} empty={(topArt.data ?? []).length === 0 ? <p className="p-4 text-sm text-stone">No sales in this period.</p> : null}>
                {(topArt.data ?? []).map((a) => (
                  <tr key={a.artwork_id ?? a.title}><td className="font-medium">{a.title}</td><td className="text-right tabular-nums">{a.units}</td><td className="text-right tabular-nums">{formatPrice(Number(a.revenue_paise))}</td></tr>
                ))}
              </CompactTable>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-medium">Sales by category</h2>
              <CompactTable head={<tr><th>Category</th><th className="text-right">Units</th><th className="text-right">Sales</th></tr>} empty={(categorySales.data ?? []).length === 0 ? <p className="p-4 text-sm text-stone">No sales in this period.</p> : null}>
                {(categorySales.data ?? []).slice(0, 6).map((c) => (
                  <tr key={c.category_name}><td className="font-medium">{c.category_name}</td><td className="text-right tabular-nums">{c.units}</td><td className="text-right tabular-nums">{formatPrice(Number(c.revenue_paise))}</td></tr>
                ))}
              </CompactTable>
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-medium">Recent transactions</h2>
            <AdminTable head={<tr><th>Order</th><th>Method</th><th>Status</th><th>When</th><th className="text-right">Amount</th></tr>}>
              {(payments.data ?? []).map((pay) => (
                <tr key={pay.id}>
                  <td>{pay.order ? <Link href={`/admin/orders/${pay.order.id}`} className="font-medium hover:underline">{pay.order.order_number}</Link> : "—"}<br /><span className="text-xs text-stone">{pay.order?.customer_name}</span></td>
                  <td>{PAYMENT_METHOD_LABELS[pay.provider]}{pay.method && pay.method !== pay.provider ? <span className="text-stone"> · {pay.method}</span> : null}{pay.provider === "test" && <StatusBadge status="pending" label="TEST" className="ml-1.5" />}</td>
                  <td><StatusBadge status={pay.status} /></td>
                  <td className="text-xs text-stone">{formatDateTime(pay.created_at)}</td>
                  <td className="text-right tabular-nums">{formatPrice(pay.amount_paise)}</td>
                </tr>
              ))}
            </AdminTable>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h2 className="mb-2 text-sm font-medium">Recent customers</h2>
              <ul className="divide-y divide-hairline border border-hairline bg-white">
                {(customers.data ?? []).map((c) => (
                  <li key={c.id}><Link href={`/admin/customers/${c.id}`} className="flex justify-between gap-3 px-4 py-2.5 text-sm hover:bg-muted/40"><span className="min-w-0 truncate">{c.full_name ?? c.email}<span className="block truncate text-xs text-stone">{c.email}</span></span><span className="shrink-0 text-xs text-stone">{formatDateTime(c.created_at)}</span></Link></li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-medium">Low stock editions</h2>
              <ul className="divide-y divide-hairline border border-hairline bg-white">
                {low.length === 0 && <li className="px-4 py-3 text-sm text-stone">All editions are above their alert level.</li>}
                {low.map((a) => (
                  <li key={a.id}><Link href={`/admin/artworks/${a.id}`} className="flex justify-between gap-3 px-4 py-2.5 text-sm hover:bg-muted/40"><span className="truncate">{a.title}</span><span className={a.stock_quantity === 0 ? "text-destructive" : "text-warning"}>{a.stock_quantity} left</span></Link></li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
