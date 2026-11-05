import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { AdminTable, PageHeader, StatCard, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { BlockForm } from "@/components/admin/sales/customer-forms"
import { setCustomerBlocked } from "@/server/actions/admin/customers"
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants"
import { formatDate, formatDateTime, formatPrice } from "@/lib/format"

export const metadata: Metadata = { title: "Customer" }

export default function CustomerPage(props: PageProps<"/admin/customers/[id]">) {
  return <Suspense fallback={<AdminSkeleton />}><Customer {...props} /></Suspense>
}

async function Customer({ params }: PageProps<"/admin/customers/[id]">) {
  await requireStaffPage()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const [{ data: p }, { data: orders }, { data: addresses }, { data: wishlist }, { data: reviews }, { data: tickets }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    supabase.from("orders").select("id, order_number, status, payment_status, total_paise, refunded_paise, created_at").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("addresses").select("*").eq("user_id", id).order("is_default", { ascending: false }),
    supabase.from("wishlists").select("wishlist_items(count)").eq("user_id", id).maybeSingle(),
    supabase.from("reviews").select("id, rating, title, status, created_at, artwork:artworks(title)").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("support_tickets").select("id, subject, status, last_message_at").eq("user_id", id).order("last_message_at", { ascending: false }),
    supabase.from("user_roles").select("role").eq("user_id", id),
  ])
  if (!p) notFound()
  const paid = (orders ?? []).filter((o) => ["paid", "partially_refunded", "refunded"].includes(o.payment_status))
  const ltv = paid.reduce((s, o) => s + o.total_paise - o.refunded_paise, 0)
  const wishCount = (wishlist?.wishlist_items as unknown as { count: number }[] | undefined)?.[0]?.count ?? 0

  return (
    <>
      <PageHeader
        back={{ href: "/admin/customers", label: "Customers" }}
        title={p.full_name ?? p.email ?? "Customer"}
        description={<>{p.email}{p.phone ? ` · ${p.phone}` : ""} · joined {formatDate(p.created_at)}{(roles ?? []).length > 0 && ` · roles: ${(roles ?? []).map((r) => r.role).join(", ")}`}</>}
        actions={p.is_blocked ? <StatusBadge status="rejected" label="Blocked" className="h-9 px-3" /> : undefined}
      />
      {p.is_blocked && p.blocked_reason && <p className="mb-5 border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">Blocked: {p.blocked_reason}</p>}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Lifetime value" value={formatPrice(ltv)} hint="Paid orders, net of refunds" />
        <StatCard label="Orders" value={(orders ?? []).length} hint={`${paid.length} paid`} />
        <StatCard label="Wishlist" value={wishCount} hint="Saved artworks" />
        <StatCard label="Reviews" value={(reviews ?? []).length} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_340px] [&>*]:min-w-0">
        <div className="space-y-5">
          <section>
            <h2 className="mb-2 text-sm font-medium">Orders</h2>
            <AdminTable head={<tr><th>Order</th><th>Status</th><th>Payment</th><th>Placed</th><th className="text-right">Total</th></tr>} empty={(orders ?? []).length === 0 ? <p className="p-4 text-sm text-stone">No orders yet.</p> : null}>
              {(orders ?? []).map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">{o.order_number}</Link></td>
                  <td><StatusBadge status={o.status} label={ORDER_STATUS_LABELS[o.status]} /></td>
                  <td><StatusBadge status={o.payment_status} label={PAYMENT_STATUS_LABELS[o.payment_status]} /></td>
                  <td className="text-xs text-stone">{formatDateTime(o.created_at)}</td>
                  <td className="text-right tabular-nums">{formatPrice(o.total_paise)}</td>
                </tr>
              ))}
            </AdminTable>
          </section>
          <section>
            <h2 className="mb-2 text-sm font-medium">Reviews</h2>
            <ul className="divide-y divide-hairline border border-hairline bg-white text-sm">
              {(reviews ?? []).length === 0 && <li className="px-4 py-3 text-stone">No reviews.</li>}
              {(reviews ?? []).map((r) => <li key={r.id} className="flex justify-between gap-3 px-4 py-2.5"><span>{"★".repeat(r.rating)} <span className="text-stone">{r.artwork?.title}</span> {r.title && `— ${r.title}`}</span><StatusBadge status={r.status} /></li>)}
            </ul>
          </section>
          <section>
            <h2 className="mb-2 text-sm font-medium">Support tickets</h2>
            <ul className="divide-y divide-hairline border border-hairline bg-white text-sm">
              {(tickets ?? []).length === 0 && <li className="px-4 py-3 text-stone">No tickets.</li>}
              {(tickets ?? []).map((t) => <li key={t.id}><Link href={`/admin/support/${t.id}`} className="flex justify-between gap-3 px-4 py-2.5 hover:bg-muted/40"><span>{t.subject}</span><StatusBadge status={t.status} /></Link></li>)}
            </ul>
          </section>
        </div>
        <div className="space-y-5">
          <section className="border border-hairline bg-white p-5">
            <h2 className="mb-3 text-sm font-medium">Addresses</h2>
            {(addresses ?? []).length === 0 && <p className="text-sm text-stone">No saved addresses.</p>}
            <ul className="space-y-3 text-sm">
              {(addresses ?? []).map((a) => (
                <li key={a.id}><p className="font-medium">{a.label ?? "Address"}{a.is_default && <span className="ml-2 text-xs text-stone">Default</span>}</p><p className="text-stone">{a.full_name}, {a.line1}{a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} {a.postal_code} · {a.phone}</p></li>
              ))}
            </ul>
          </section>
          <section className="border border-hairline bg-white p-5">
            <h2 className="mb-3 text-sm font-medium">Account access</h2>
            <p className="mb-2 text-xs text-stone">Marketing emails: {p.marketing_opt_in ? "opted in" : "opted out"}</p>
            <BlockForm action={setCustomerBlocked.bind(null, p.id)} blocked={p.is_blocked} />
          </section>
        </div>
      </div>
    </>
  )
}
