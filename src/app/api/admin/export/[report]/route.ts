import type { NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { assertStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { csvResponse, rupees, toCsv } from "@/components/admin/sales/csv"
import { bucketLabel, parseRange } from "@/components/admin/sales/range"
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants"
import type { Database } from "@/types/database"

type E = Database["public"]["Enums"]
const notFound = () => new Response("Not found", { status: 404 })

/** CSV exports for staff. Anyone else gets a 404 (the endpoint is not advertised). */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/admin/export/[report]">) {
  const { report } = await ctx.params
  let viewer
  try {
    viewer = await assertStaff()
  } catch {
    return notFound()
  }
  const sp = Object.fromEntries(request.nextUrl.searchParams.entries())
  const supabase = await createClient()
  const range = await parseRange(sp, "30d")
  const from = range.from.toISOString()
  const to = range.to.toISOString()
  const stamp = new Date().toISOString().slice(0, 10)
  let csv: string

  switch (report) {
    case "orders": {
      let q = supabase.from("orders").select("order_number, created_at, customer_name, email, phone, status, payment_status, payment_method, subtotal_paise, discount_paise, shipping_paise, cod_fee_paise, tax_paise, total_paise, refunded_paise, coupon_code, shipping_address").order("created_at", { ascending: false }).limit(10000)
      if (sp.q) {
        const t = sp.q.replace(/[%,()"]/g, "")
        q = q.or(`order_number.ilike.%${t}%,email.ilike.%${t}%,customer_name.ilike.%${t}%`)
      }
      if (sp.status && sp.status in ORDER_STATUS_LABELS) q = q.eq("status", sp.status as E["order_status"])
      if (sp.payment && sp.payment in PAYMENT_STATUS_LABELS) q = q.eq("payment_status", sp.payment as E["payment_status"])
      if (sp.method && sp.method in PAYMENT_METHOD_LABELS) q = q.eq("payment_method", sp.method as E["payment_method"])
      if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) q = q.gte("created_at", `${sp.from}T00:00:00Z`)
      if (sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) q = q.lte("created_at", `${sp.to}T23:59:59Z`)
      if (sp.attention === "1") q = q.eq("needs_attention", true)
      const { data } = await q
      csv = toCsv(data ?? [], [
        { key: "order_number", header: "Order" }, { key: "created_at", header: "Placed (UTC)" }, { key: "customer_name", header: "Customer" },
        { key: "email", header: "Email" }, { key: "phone", header: "Phone" }, { key: "status", header: "Status" }, { key: "payment_status", header: "Payment status" },
        { key: "payment_method", header: "Method" }, { key: (r) => rupees(r.subtotal_paise), header: "Subtotal (INR)" }, { key: (r) => rupees(r.discount_paise), header: "Discount" },
        { key: (r) => rupees(r.shipping_paise), header: "Shipping" }, { key: (r) => rupees(r.cod_fee_paise), header: "COD fee" }, { key: (r) => rupees(r.tax_paise), header: "GST" },
        { key: (r) => rupees(r.total_paise), header: "Total" }, { key: (r) => rupees(r.refunded_paise), header: "Refunded" }, { key: "coupon_code", header: "Coupon" },
        { key: (r) => (r.shipping_address as Record<string, string>)?.city, header: "City" }, { key: (r) => (r.shipping_address as Record<string, string>)?.state, header: "State" },
      ])
      break
    }
    case "customers": {
      const { data } = await supabase.rpc("admin_customers", { p_query: sp.q ?? null, p_filter: sp.filter ?? "all", p_limit: 200, p_offset: 0 })
      // admin_customers caps a page at 200; page through for a full export
      const rows = [...(data ?? [])]
      const total = Number(data?.[0]?.total_count ?? 0)
      for (let off = 200; off < Math.min(total, 20000); off += 200) {
        const { data: more } = await supabase.rpc("admin_customers", { p_query: sp.q ?? null, p_filter: sp.filter ?? "all", p_limit: 200, p_offset: off })
        rows.push(...(more ?? []))
      }
      csv = toCsv(rows, [
        { key: "full_name", header: "Name" }, { key: "email", header: "Email" }, { key: "phone", header: "Phone" }, { key: "created_at", header: "Joined (UTC)" },
        { key: "order_count", header: "Orders" }, { key: (r) => rupees(Number(r.lifetime_paise)), header: "Lifetime value (INR)" }, { key: "last_order_at", header: "Last order" }, { key: "is_blocked", header: "Blocked" },
      ])
      break
    }
    case "subscribers": {
      let q = supabase.from("newsletter_subscribers").select("email, status, source, subscribed_at, unsubscribed_at").order("subscribed_at", { ascending: false }).limit(50000)
      if (sp.status === "subscribed" || sp.status === "unsubscribed") q = q.eq("status", sp.status)
      const { data } = await q
      csv = toCsv(data ?? [], [{ key: "email", header: "Email" }, { key: "status", header: "Status" }, { key: "source", header: "Source" }, { key: "subscribed_at", header: "Subscribed" }, { key: "unsubscribed_at", header: "Unsubscribed" }])
      break
    }
    case "sales": {
      const grain = ["day", "week", "month"].includes(sp.grain ?? "") ? (sp.grain as "day" | "week" | "month") : range.grain
      const { data } = await supabase.rpc("admin_sales_series", { p_from: from, p_to: to, p_grain: grain })
      csv = toCsv(data ?? [], [{ key: "bucket", header: `Period start (${grain})` }, { key: (r) => bucketLabel(r.bucket, grain), header: "Label" }, { key: (r) => rupees(Number(r.revenue_paise)), header: "Revenue (INR)" }, { key: "orders", header: "Orders" }, { key: "new_customers", header: "New customers" }])
      break
    }
    case "top-artworks": {
      const { data } = await supabase.rpc("admin_top_artworks", { p_from: from, p_to: to, p_limit: 500 })
      csv = toCsv(data ?? [], [{ key: "title", header: "Artwork" }, { key: "units", header: "Units" }, { key: (r) => rupees(Number(r.revenue_paise)), header: "Sales (INR)" }])
      break
    }
    case "categories": {
      const { data } = await supabase.rpc("admin_category_sales", { p_from: from, p_to: to })
      csv = toCsv(data ?? [], [{ key: "category_name", header: "Category" }, { key: "units", header: "Units" }, { key: (r) => rupees(Number(r.revenue_paise)), header: "Sales (INR)" }])
      break
    }
    case "coupons": {
      const { data } = await supabase.from("coupon_usage").select("created_at, email, discount_paise, coupon:coupons(code), order:orders(order_number, total_paise)").gte("created_at", from).lt("created_at", to).order("created_at", { ascending: false }).limit(20000)
      csv = toCsv(data ?? [], [{ key: (r) => r.coupon?.code, header: "Code" }, { key: (r) => r.order?.order_number, header: "Order" }, { key: "email", header: "Customer" }, { key: "created_at", header: "Used (UTC)" }, { key: (r) => rupees(r.discount_paise), header: "Discount (INR)" }, { key: (r) => rupees(r.order?.total_paise), header: "Order total (INR)" }])
      break
    }
    case "refunds": {
      const { data } = await supabase.from("refunds").select("created_at, processed_at, status, amount_paise, reason, provider_refund_id, order:orders(order_number, email)").gte("created_at", from).lt("created_at", to).order("created_at", { ascending: false }).limit(20000)
      csv = toCsv(data ?? [], [{ key: (r) => r.order?.order_number, header: "Order" }, { key: (r) => r.order?.email, header: "Customer" }, { key: "status", header: "Status" }, { key: (r) => rupees(r.amount_paise), header: "Amount (INR)" }, { key: "reason", header: "Reason" }, { key: "provider_refund_id", header: "Reference" }, { key: "created_at", header: "Created" }, { key: "processed_at", header: "Processed" }])
      break
    }
    default:
      return notFound()
  }
  await audit(viewer, "export.csv", "report", report, `${report} export`)
  return csvResponse(csv, `think-of-art-${report}-${stamp}.csv`)
}
