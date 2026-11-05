import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { PageHeader, StatCard } from "@/components/admin/ui"
import { RangeBar } from "@/components/admin/sales/range-bar"
import { bucketLabel, parseRange } from "@/components/admin/sales/range"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { CompactTable } from "@/components/admin/sales/compact-table"
import { RankBarChart, TimeBarChart, TimeLineChart } from "@/components/admin/sales/charts"
import { formatNumber, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Reports" }

type Kpis = {
  gross_sales_paise: number; net_revenue_paise: number; discounts_paise: number; tax_paise: number; shipping_paise: number; orders: number
  avg_order_value_paise: number; buyers: number; repeat_buyers: number; repeat_purchase_rate: number; coupon_orders: number; coupon_discount_paise: number
  refund_count: number; refunded_paise: number; refund_rate: number; sessions: number; conversion_rate: number
  funnel: { viewers: number; carters: number; checkouts: number; purchasers: number }
  coupon_breakdown: { code: string; orders: number; discount_paise: number }[]
}

export default function ReportsPage(props: PageProps<"/admin/reports">) {
  return <Suspense fallback={<AdminSkeleton />}><Reports {...props} /></Suspense>
}

function Panel({ title, sub, csv, children, className }: { title: string; sub?: string; csv?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("border border-hairline bg-white p-5", className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div><h2 className="text-sm font-medium">{title}</h2>{sub && <p className="text-xs text-stone">{sub}</p>}</div>
        {csv && <a href={csv} className="shrink-0 text-xs underline underline-offset-4">CSV</a>}
      </div>
      {children}
    </section>
  )
}

async function Reports({ searchParams }: PageProps<"/admin/reports">) {
  await requireStaffPage()
  const sp = await searchParams
  const range = await parseRange(sp)
  const grainParam = typeof sp.grain === "string" && ["day", "week", "month"].includes(sp.grain) ? (sp.grain as "day" | "week" | "month") : null
  const grain = grainParam ?? range.grain
  const from = range.from.toISOString()
  const to = range.to.toISOString()
  const supabase = await createClient()
  const [kpiRes, series, topArt, cats] = await Promise.all([
    supabase.rpc("admin_report_kpis", { p_from: from, p_to: to }),
    supabase.rpc("admin_sales_series", { p_from: from, p_to: to, p_grain: grain }),
    supabase.rpc("admin_top_artworks", { p_from: from, p_to: to, p_limit: 15 }),
    supabase.rpc("admin_category_sales", { p_from: from, p_to: to }),
  ])
  const k = (kpiRes.data ?? {}) as Kpis
  const points = (series.data ?? []).map((r) => ({ label: bucketLabel(r.bucket, grain), revenue: Number(r.revenue_paise), orders: Number(r.orders), customers: Number(r.new_customers) }))
  const rangeQs = range.preset === "custom" ? `range=custom&from=${range.fromParam}&to=${range.toParam}` : `range=${range.preset}`
  const csv = (report: string) => `/api/admin/export/${report}?${rangeQs}&grain=${grain}`
  const funnel = k.funnel ?? { viewers: 0, carters: 0, checkouts: 0, purchasers: 0 }

  return (
    <>
      <PageHeader title="Reports" description={`${range.label}. Revenue figures count paid orders; net revenue is after refunds.`} />
      <div className="flex flex-wrap items-start gap-3">
        <RangeBar basePath="/admin/reports" range={range} extra={grainParam ? { grain: grainParam } : undefined} />
        <div className="mb-6 flex border border-hairline bg-white" role="group" aria-label="Group by">
          {(["day", "week", "month"] as const).map((g) => (
            <Link key={g} href={`/admin/reports?${rangeQs}&grain=${g}`} aria-current={grain === g ? "true" : undefined} className={cn("px-3 py-2 text-xs font-medium capitalize", grain === g ? "bg-ink text-paper" : "text-ink/75 hover:text-ink")}>{g}</Link>
          ))}
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Net revenue" value={formatPrice(k.net_revenue_paise ?? 0)} hint={`Gross ${formatPrice(k.gross_sales_paise ?? 0)}`} />
        <StatCard label="Paid orders" value={formatNumber(k.orders ?? 0)} hint={`Average order ${formatPrice(k.avg_order_value_paise ?? 0)}`} />
        <StatCard label="Conversion rate" value={`${Number(k.conversion_rate ?? 0).toFixed(2)}%`} hint={`${formatNumber(funnel.purchasers)} purchasing sessions of ${formatNumber(k.sessions ?? 0)}`} />
        <StatCard label="Repeat purchase rate" value={`${Number(k.repeat_purchase_rate ?? 0).toFixed(1)}%`} hint={`${formatNumber(k.repeat_buyers ?? 0)} of ${formatNumber(k.buyers ?? 0)} buyers ordered again`} />
        <StatCard label="Discounts given" value={formatPrice(k.discounts_paise ?? 0)} hint={`${formatNumber(k.coupon_orders ?? 0)} orders used a coupon`} />
        <StatCard label="Refunds" value={formatPrice(k.refunded_paise ?? 0)} hint={`${formatNumber(k.refund_count ?? 0)} refunds · ${Number(k.refund_rate ?? 0).toFixed(1)}% of orders`} tone={(k.refund_count ?? 0) > 0 ? "warning" : "default"} />
        <StatCard label="GST collected" value={formatPrice(k.tax_paise ?? 0)} />
        <StatCard label="Shipping charged" value={formatPrice(k.shipping_paise ?? 0)} />
      </section>

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        <Panel title={`Revenue by ${grain}`} sub="Paid orders, net of refunds" csv={csv("sales")}>
          <TimeBarChart data={points.map((p) => ({ label: p.label, value: p.revenue }))} kind="money" name="Revenue" />
        </Panel>
        <Panel title={`Orders by ${grain}`} sub="Placed orders, excluding unpaid and expired">
          <TimeLineChart data={points.map((p) => ({ label: p.label, value: p.orders }))} kind="count" name="Orders" />
        </Panel>
        <Panel title={`New customers by ${grain}`} sub="Account sign-ups">
          <TimeBarChart data={points.map((p) => ({ label: p.label, value: p.customers }))} kind="count" name="New customers" />
        </Panel>
        <Panel title="Conversion funnel" sub="Distinct sessions reaching each step (first-party events)">
          <RankBarChart
            data={[
              { label: "Viewed an artwork", value: funnel.viewers },
              { label: "Added to cart", value: funnel.carters },
              { label: "Began checkout", value: funnel.checkouts },
              { label: "Purchased", value: funnel.purchasers },
            ]}
            kind="count"
            name="Sessions"
            labelHeader="Step"
          />
        </Panel>
        <Panel title="Sales by category" sub="Net of discounts, before GST" csv={csv("categories")}>
          {(cats.data ?? []).length ? <RankBarChart data={(cats.data ?? []).map((c) => ({ label: c.category_name, value: Number(c.revenue_paise) }))} kind="money" name="Sales" /> : <p className="text-sm text-stone">No sales in this period.</p>}
        </Panel>
        <Panel title="Coupon usage" csv={csv("coupons")}>
          <CompactTable head={<tr><th>Code</th><th className="text-right">Orders</th><th className="text-right">Discount</th></tr>} empty={(k.coupon_breakdown ?? []).length === 0 ? <p className="p-3 text-sm text-stone">No coupons used.</p> : null}>
            {(k.coupon_breakdown ?? []).map((c) => <tr key={c.code}><td className="font-mono">{c.code}</td><td className="text-right tabular-nums">{c.orders}</td><td className="text-right tabular-nums">{formatPrice(Number(c.discount_paise))}</td></tr>)}
          </CompactTable>
        </Panel>
        <Panel title="Top-selling artworks" csv={csv("top-artworks")}>
          <CompactTable head={<tr><th>Artwork</th><th className="text-right">Units</th><th className="text-right">Sales</th></tr>} empty={(topArt.data ?? []).length === 0 ? <p className="p-3 text-sm text-stone">No sales.</p> : null}>
            {(topArt.data ?? []).map((a) => <tr key={a.artwork_id ?? a.title}><td>{a.title}</td><td className="text-right tabular-nums">{a.units}</td><td className="text-right tabular-nums">{formatPrice(Number(a.revenue_paise))}</td></tr>)}
          </CompactTable>
        </Panel>
      </div>
    </>
  )
}
