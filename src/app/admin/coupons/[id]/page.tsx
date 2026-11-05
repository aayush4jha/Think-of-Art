import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { AdminTable, PageHeader, StatCard } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { CouponForm } from "@/components/admin/sales/coupon-form"
import { ActionButton } from "@/components/admin/sales/action-button"
import { deleteCoupon, saveCoupon } from "@/server/actions/admin/coupons"
import { formatDateTime, formatPrice } from "@/lib/format"

export const metadata: Metadata = { title: "Coupon" }

export default function CouponPage(props: PageProps<"/admin/coupons/[id]">) {
  return <Suspense fallback={<AdminSkeleton />}><Coupon {...props} /></Suspense>
}

async function Coupon({ params }: PageProps<"/admin/coupons/[id]">) {
  await requireStaffPage()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const [{ data: c }, { data: categories }, { data: usage }] = await Promise.all([
    supabase.from("coupons").select("*").eq("id", id).maybeSingle(),
    supabase.from("categories").select("id, name").is("term_id", null).order("sort_order"),
    supabase.from("coupon_usage").select("id, email, discount_paise, created_at, order:orders(id, order_number, total_paise, status)").eq("coupon_id", id).order("created_at", { ascending: false }).limit(100),
  ])
  if (!c) notFound()
  const given = (usage ?? []).reduce((s, u) => s + u.discount_paise, 0)
  const revenue = (usage ?? []).reduce((s, u) => s + (u.order?.total_paise ?? 0), 0)
  return (
    <>
      <PageHeader
        back={{ href: "/admin/coupons", label: "Coupons" }}
        title={c.code}
        actions={c.used_count === 0 ? <ActionButton action={deleteCoupon.bind(null, c.id)} label="Delete" confirm={{ title: `Delete ${c.code}?`, description: "This coupon has never been used. Deleting it can't be undone.", destructive: true, confirmLabel: "Delete" }} /> : undefined}
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Times used" value={c.used_count} hint={c.usage_limit ? `of ${c.usage_limit}` : "No limit"} />
        <StatCard label="Discount given" value={formatPrice(given)} />
        <StatCard label="Order value with this code" value={formatPrice(revenue)} />
      </div>
      <CouponForm action={saveCoupon} coupon={c} categories={categories ?? []} />
      <h2 className="mt-8 mb-2 text-sm font-medium">Recent uses</h2>
      <AdminTable head={<tr><th>Order</th><th>Customer</th><th>When</th><th className="text-right">Discount</th></tr>} empty={(usage ?? []).length === 0 ? <p className="p-4 text-sm text-stone">Not used yet.</p> : null}>
        {(usage ?? []).map((u) => (
          <tr key={u.id}>
            <td>{u.order ? <Link href={`/admin/orders/${u.order.id}`} className="font-medium hover:underline">{u.order.order_number}</Link> : "—"}</td>
            <td className="text-xs">{u.email}</td>
            <td className="text-xs text-stone">{formatDateTime(u.created_at)}</td>
            <td className="text-right tabular-nums">{formatPrice(u.discount_paise)}</td>
          </tr>
        ))}
      </AdminTable>
    </>
  )
}
