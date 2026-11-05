import Link from "next/link"
import { Receipt } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { AdminTable, StatusBadge } from "@/components/admin/ui"
import { EmptyState } from "@/components/common/empty-state"
import { PAYMENT_METHOD_LABELS } from "@/lib/constants"
import { formatDateTime, formatPricePrecise } from "@/lib/format"

export const metadata = { title: "Payment history" }

export default async function PaymentsPage() {
  const viewer = await requireUser("/account/payments")
  const supabase = await createClient()
  const [{ data: payments }, { data: refunds }] = await Promise.all([
    supabase.from("payments").select("id, provider, status, method, amount_paise, created_at, captured_at, provider_payment_id, order:orders!inner(id, order_number, user_id)").eq("order.user_id", viewer.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("refunds").select("id, amount_paise, status, created_at, processed_at, order:orders!inner(id, order_number, user_id)").eq("order.user_id", viewer.id).order("created_at", { ascending: false }),
  ])
  if (!payments?.length) return <EmptyState icon={Receipt} title="No payments yet" />
  return (
    <div className="space-y-10">
      <h1 className="display-md">Payment history</h1>
      <AdminTable head={<tr><th>Date</th><th>Order</th><th>Method</th><th>Reference</th><th>Status</th><th className="text-right">Amount</th></tr>}>
        {payments.map((p) => (
          <tr key={p.id}>
            <td className="text-stone">{formatDateTime(p.captured_at ?? p.created_at)}</td>
            <td><Link href={`/account/orders/${p.order.id}`} className="link-underline">{p.order.order_number}</Link></td>
            <td>{PAYMENT_METHOD_LABELS[p.provider]}{p.method && p.provider !== "cod" ? ` · ${p.method}` : ""}{p.provider === "test" && <span className="ml-1 text-[10px] text-warning">TEST</span>}</td>
            <td className="font-mono text-xs text-stone">{p.provider_payment_id ?? "—"}</td>
            <td><StatusBadge status={p.status} /></td>
            <td className="text-right tabular-nums">{formatPricePrecise(p.amount_paise)}</td>
          </tr>
        ))}
      </AdminTable>
      {refunds && refunds.length > 0 && (
        <section>
          <h2 className="mb-4 font-display text-2xl">Refunds</h2>
          <AdminTable head={<tr><th>Date</th><th>Order</th><th>Status</th><th className="text-right">Amount</th></tr>}>
            {refunds.map((r) => (
              <tr key={r.id}><td className="text-stone">{formatDateTime(r.processed_at ?? r.created_at)}</td><td>{r.order.order_number}</td><td><StatusBadge status={r.status} /></td><td className="text-right tabular-nums">{formatPricePrecise(r.amount_paise)}</td></tr>
            ))}
          </AdminTable>
        </section>
      )}
    </div>
  )
}
