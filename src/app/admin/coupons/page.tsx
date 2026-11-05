import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { ActionButton } from "@/components/admin/sales/action-button"
import { Button } from "@/components/ui/button"
import { setCouponActive } from "@/server/actions/admin/coupons"
import { formatDateTime, formatPrice } from "@/lib/format"

export const metadata: Metadata = { title: "Coupons" }

export default function CouponsPage() {
  return <Suspense fallback={<AdminSkeleton rows={8} />}><Coupons /></Suspense>
}

/** Data loader (not a component): classifies each coupon against the current time. */
async function loadCoupons() {
  const supabase = await createClient()
  const [{ data: coupons }, { data: usage }] = await Promise.all([
    supabase.from("coupons").select("*, category:categories(name)").order("created_at", { ascending: false }),
    supabase.from("coupon_usage").select("coupon_id, discount_paise"),
  ])
  const given = new Map<string, number>()
  for (const u of usage ?? []) given.set(u.coupon_id, (given.get(u.coupon_id) ?? 0) + u.discount_paise)
  const now = Date.now()
  return (coupons ?? []).map((c) => {
    const expired = c.expires_at && new Date(c.expires_at).getTime() <= now
    const scheduled = c.starts_at && new Date(c.starts_at).getTime() > now
    const exhausted = c.usage_limit != null && c.used_count >= c.usage_limit
    return { ...c, given: given.get(c.id) ?? 0, state: !c.is_active ? "inactive" : expired ? "expired" : exhausted ? "exhausted" : scheduled ? "scheduled" : "active" }
  })
}

async function Coupons() {
  await requireStaffPage()
  const coupons = await loadCoupons()

  return (
    <>
      <PageHeader title="Coupons" description="Discount codes customers can apply in the cart." actions={<Button asChild size="sm"><Link href="/admin/coupons/new"><Plus className="size-4" /> New coupon</Link></Button>} />
      <AdminTable head={<tr><th>Code</th><th>Discount</th><th>Rules</th><th>Validity</th><th className="text-right">Used</th><th className="text-right">Discount given</th><th>Status</th><th /></tr>} empty={coupons.length === 0 ? <p className="p-6 text-center text-sm text-stone">No coupons yet.</p> : null}>
        {coupons.map((c) => {
          const state = c.state
          return (
            <tr key={c.id}>
              <td><Link href={`/admin/coupons/${c.id}`} className="font-mono font-medium hover:underline">{c.code}</Link>{c.description && <p className="text-xs text-stone">{c.description}</p>}</td>
              <td>{c.discount_type === "percentage" ? `${c.discount_value}%` : formatPrice(c.discount_value)}{c.max_discount_paise ? <p className="text-xs text-stone">max {formatPrice(c.max_discount_paise)}</p> : null}</td>
              <td className="text-xs text-stone">
                {[c.min_cart_paise ? `min ${formatPrice(c.min_cart_paise)}` : null, c.first_order_only ? "first order" : null, c.category?.name, c.per_user_limit ? `${c.per_user_limit}/customer` : null].filter(Boolean).join(" · ") || "—"}
              </td>
              <td className="text-xs text-stone">{c.starts_at ? `From ${formatDateTime(c.starts_at)}` : "Now"}<br />{c.expires_at ? `Until ${formatDateTime(c.expires_at)}` : "No expiry"}</td>
              <td className="text-right tabular-nums">{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ""}</td>
              <td className="text-right tabular-nums">{formatPrice(c.given)}</td>
              <td><StatusBadge status={state === "active" ? "active" : state === "scheduled" ? "pending" : "inactive"} label={state} /></td>
              <td className="text-right">
                <ActionButton action={setCouponActive.bind(null, c.id, !c.is_active)} label={c.is_active ? "Deactivate" : "Activate"} size="xs" />
              </td>
            </tr>
          )
        })}
      </AdminTable>
    </>
  )
}
