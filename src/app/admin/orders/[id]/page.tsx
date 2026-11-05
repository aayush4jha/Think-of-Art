import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { AlertTriangle, ExternalLink, FileText } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { integrations } from "@/server/env"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { ActionButton } from "@/components/admin/sales/action-button"
import { CancelForm, NoteForm, RefundForm, ShipmentForm, StatusForm } from "@/components/admin/sales/order-forms"
import { CANCELLABLE, NEXT_STATUSES } from "@/components/admin/sales/order-rules"
import { addManualShipment, addOrderNote, advanceOrderStatus, cancelOrderAsStaff, clearOrderAttention, createShiprocketShipment, issueRefund, syncShipmentTracking } from "@/server/actions/admin/orders"
import { EDITION_LABELS, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants"
import { formatDate, formatDateTime, formatPrice, formatPricePrecise } from "@/lib/format"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Order" }

export default function OrderDetailPage(props: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <OrderDetail {...props} />
    </Suspense>
  )
}

function Card({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`border border-hairline bg-white p-5 ${className ?? ""}`}>
      <h2 className="mb-3 text-sm font-medium">{title}</h2>
      {children}
    </section>
  )
}

async function OrderDetail({ params }: PageProps<"/admin/orders/[id]">) {
  await requireStaffPage()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const { data: o } = await supabase
    .from("orders")
    .select(
      `*, order_items(*), order_status_history(id, status, note, is_customer_visible, created_by, created_at),
       order_notes(id, body, author_id, created_at), payments(*), refunds(*), shipments(*)`
    )
    .eq("id", id)
    .maybeSingle()
  if (!o) notFound()

  const actorIds = [...new Set([...o.order_notes.map((n) => n.author_id), ...o.order_status_history.map((h) => h.created_by), ...o.refunds.map((r) => r.initiated_by)].filter((x): x is string => Boolean(x)))]
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", actorIds) : { data: [] }
  const who = (uid: string | null) => (uid ? actors?.find((a) => a.id === uid)?.full_name ?? actors?.find((a) => a.id === uid)?.email ?? "Staff" : "System")

  const ship = o.shipping_address as Record<string, string | null>
  const bill = o.billing_address as Record<string, string | null>
  const tax = o.tax_breakdown as { kind?: string; cgstPaise?: number; sgstPaise?: number; igstPaise?: number; label?: string }
  const history = [...o.order_status_history].sort((a, b) => a.created_at.localeCompare(b.created_at))
  const notes = [...o.order_notes].sort((a, b) => b.created_at.localeCompare(a.created_at))
  const pendingRefunds = o.refunds.filter((r) => r.status === "pending").reduce((s, r) => s + r.amount_paise, 0)
  const refundable = o.total_paise - o.refunded_paise - pendingRefunds
  const captured = o.payments.find((p) => p.status === "captured" || p.status === "refunded")
  const canRefund = ["paid", "partially_refunded"].includes(o.payment_status) && refundable > 0 && Boolean(captured)
  const next = NEXT_STATUSES[o.status] ?? []
  const canShip = ["confirmed", "processing", "packed", "shipped"].includes(o.status)
  const hasShiprocket = o.shipments.some((s) => s.provider === "shiprocket")
  const address = (a: Record<string, string | null>) => [a.full_name, [a.line1, a.line2].filter(Boolean).join(", "), a.landmark, `${a.city}, ${a.state} ${a.postal_code}`, a.phone].filter(Boolean)

  return (
    <>
      <PageHeader
        back={{ href: "/admin/orders", label: "Orders" }}
        title={`Order ${o.order_number}`}
        description={<>Placed {formatDateTime(o.placed_at)} · {PAYMENT_METHOD_LABELS[o.payment_method]}{o.payment_method === "test" && <StatusBadge status="pending" label="TEST" className="ml-2" />}</>}
        actions={
          <>
            <StatusBadge status={o.status} label={ORDER_STATUS_LABELS[o.status]} className="h-9 px-3" />
            <StatusBadge status={o.payment_status} label={PAYMENT_STATUS_LABELS[o.payment_status]} className="h-9 px-3" />
            <Button asChild variant="outline" size="sm"><Link href={`/invoices/${o.id}`} target="_blank"><FileText className="size-4" /> Invoice</Link></Button>
          </>
        }
      />

      {o.needs_attention && (
        <div className="mb-5 flex flex-wrap items-center gap-3 border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">
          <AlertTriangle className="size-4 text-destructive" />
          <span className="flex-1">{o.attention_reason ?? "Flagged for attention"}</span>
          <ActionButton action={clearOrderAttention.bind(null, o.id)} label="Clear flag" confirm={{ title: "Clear this flag?", description: "Only clear it once the issue (e.g. a pending refund) has been resolved." }} />
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_380px] [&>*]:min-w-0">
        <div className="space-y-5">
          <Card title="Items">
            <AdminTable head={<tr><th>Artwork</th><th className="text-right">Qty</th><th className="text-right">Price</th><th className="text-right">Discount</th><th className="text-right">GST</th></tr>}>
              {o.order_items.map((i) => (
                <tr key={i.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <span className="relative size-12 shrink-0 bg-wall">{i.image_url && <Image src={i.image_url} alt="" fill sizes="48px" className="object-contain p-1" />}</span>
                      <div className="min-w-0">
                        {i.artwork_id ? <Link href={`/admin/artworks/${i.artwork_id}`} className="font-medium hover:underline">{i.title}</Link> : <span className="font-medium">{i.title}</span>}
                        <p className="text-xs text-stone">{EDITION_LABELS[i.edition_type]}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{i.quantity}</td>
                  <td className="text-right tabular-nums">{formatPrice(i.line_subtotal_paise)}</td>
                  <td className="text-right tabular-nums">{i.discount_paise ? `− ${formatPrice(i.discount_paise)}` : "—"}</td>
                  <td className="text-right tabular-nums">{formatPricePrecise(i.tax_paise)}<span className="block text-[10px] text-stone">{Number(i.tax_rate_percent)}%</span></td>
                </tr>
              ))}
            </AdminTable>
            <dl className="mt-4 ml-auto max-w-sm space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-stone">Subtotal</dt><dd className="tabular-nums">{formatPrice(o.subtotal_paise)}</dd></div>
              {o.discount_paise > 0 && <div className="flex justify-between"><dt className="text-stone">Discount {o.coupon_code && `(${o.coupon_code})`}</dt><dd className="tabular-nums">− {formatPrice(o.discount_paise)}</dd></div>}
              <div className="flex justify-between"><dt className="text-stone">Shipping ({o.delivery_method})</dt><dd className="tabular-nums">{o.shipping_paise ? formatPrice(o.shipping_paise) : "Free"}</dd></div>
              {o.cod_fee_paise > 0 && <div className="flex justify-between"><dt className="text-stone">COD fee</dt><dd className="tabular-nums">{formatPrice(o.cod_fee_paise)}</dd></div>}
              <div className="flex justify-between"><dt className="text-stone">{tax.label ?? "GST"} {o.prices_include_tax ? "(included)" : ""}</dt><dd className="tabular-nums">{formatPricePrecise(o.tax_paise)}</dd></div>
              {tax.kind === "intra_state" && <div className="flex justify-between text-xs text-stone"><dt>CGST + SGST</dt><dd>{formatPricePrecise(tax.cgstPaise ?? 0)} + {formatPricePrecise(tax.sgstPaise ?? 0)}</dd></div>}
              {tax.kind === "inter_state" && <div className="flex justify-between text-xs text-stone"><dt>IGST</dt><dd>{formatPricePrecise(tax.igstPaise ?? 0)}</dd></div>}
              <div className="flex justify-between border-t border-hairline pt-2 font-medium"><dt>Total</dt><dd className="tabular-nums">{formatPrice(o.total_paise)}</dd></div>
              {o.refunded_paise > 0 && <div className="flex justify-between text-destructive"><dt>Refunded</dt><dd className="tabular-nums">− {formatPricePrecise(o.refunded_paise)}</dd></div>}
            </dl>
          </Card>

          <Card title="Payments">
            {o.payments.length === 0 ? <p className="text-sm text-stone">No payment records.</p> : (
              <AdminTable head={<tr><th>Provider</th><th>Status</th><th>Reference</th><th>When</th><th className="text-right">Amount</th></tr>}>
                {o.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{PAYMENT_METHOD_LABELS[p.provider]}{p.provider === "test" && <StatusBadge status="pending" label="TEST" className="ml-1.5" />}{p.method && <p className="text-xs text-stone">{p.method}</p>}</td>
                    <td><StatusBadge status={p.status} />{p.signature_verified && <p className="mt-1 text-[10px] text-success">Signature verified</p>}{p.error_description && <p className="mt-1 text-xs text-destructive">{p.error_description}</p>}</td>
                    <td className="font-mono text-[11px] text-stone">{p.provider_payment_id ?? p.provider_order_id ?? "—"}</td>
                    <td className="text-xs text-stone">{formatDateTime(p.captured_at ?? p.created_at)}</td>
                    <td className="text-right tabular-nums">{formatPrice(p.amount_paise)}</td>
                  </tr>
                ))}
              </AdminTable>
            )}
            {o.refunds.length > 0 && (
              <>
                <h3 className="mt-5 mb-2 text-xs font-medium tracking-wide text-stone uppercase">Refunds</h3>
                <AdminTable head={<tr><th>Status</th><th>Reason</th><th>Reference</th><th>By</th><th className="text-right">Amount</th></tr>}>
                  {o.refunds.map((r) => (
                    <tr key={r.id}>
                      <td><StatusBadge status={r.status} />{r.error_description && <p className="mt-1 text-xs text-destructive">{r.error_description}</p>}</td>
                      <td className="text-xs">{r.reason}</td>
                      <td className="font-mono text-[11px] text-stone">{r.provider_refund_id ?? "—"}{r.provider_refund_id?.startsWith("test_refund_") && <span className="ml-1 font-sans text-warning">(simulated)</span>}</td>
                      <td className="text-xs text-stone">{who(r.initiated_by)}<br />{formatDateTime(r.created_at)}</td>
                      <td className="text-right tabular-nums">{formatPricePrecise(r.amount_paise)}</td>
                    </tr>
                  ))}
                </AdminTable>
              </>
            )}
          </Card>

          <Card title="Shipments">
            {o.shipments.length === 0 && <p className="text-sm text-stone">Not shipped yet.</p>}
            <div className="space-y-3">
              {o.shipments.map((s) => {
                const events = (Array.isArray(s.events) ? s.events : []) as { at: string; status: string; location?: string | null }[]
                return (
                  <div key={s.id} className="border border-hairline p-4">
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="font-medium">{s.courier_name ?? "Courier pending"}</span>
                      {s.tracking_number && <span className="font-mono text-xs">{s.tracking_number}</span>}
                      <StatusBadge status={s.status} />
                      <span className="text-xs text-stone">{s.provider === "shiprocket" ? "Shiprocket" : "Manual"}{s.last_synced_at && ` · synced ${formatDateTime(s.last_synced_at)}`}</span>
                      <span className="ml-auto flex gap-2">
                        {s.tracking_url && <a href={s.tracking_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs underline">Track <ExternalLink className="size-3" /></a>}
                        {s.provider === "shiprocket" && integrations.shiprocket && <ActionButton action={syncShipmentTracking.bind(null, s.id)} label="Sync tracking" size="xs" />}
                      </span>
                    </div>
                    {events.length > 0 && (
                      <ul className="mt-3 space-y-1 text-xs text-stone">
                        {[...events].reverse().slice(0, 6).map((e, k) => <li key={k}>{formatDateTime(e.at)} — {e.status}{e.location ? `, ${e.location}` : ""}</li>)}
                      </ul>
                    )}
                    {s.estimated_delivery_date && <p className="mt-2 text-xs text-stone">Estimated delivery {formatDate(s.estimated_delivery_date)}</p>}
                  </div>
                )
              })}
            </div>
            {canShip && (
              <div className="mt-5 border-t border-hairline pt-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-medium tracking-wide text-stone uppercase">Add a shipment</h3>
                  {integrations.shiprocket && !hasShiprocket && o.status !== "shipped" && (
                    <ActionButton action={createShiprocketShipment.bind(null, o.id)} label="Book with Shiprocket" confirm={{ title: "Book this order with Shiprocket?", description: "Creates the order in Shiprocket and requests an AWB. Charges apply as per your Shiprocket plan.", confirmLabel: "Book shipment" }} />
                  )}
                </div>
                {!integrations.shiprocket && <p className="mb-3 text-xs text-stone">Shiprocket isn&apos;t configured — enter the courier and tracking details manually.</p>}
                <ShipmentForm action={addManualShipment.bind(null, o.id)} canMarkShipped={(NEXT_STATUSES[o.status] ?? []).includes("shipped")} />
              </div>
            )}
          </Card>

          <Card title="Timeline">
            <ol className="space-y-3 border-l border-hairline pl-5 text-sm">
              {history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute top-1.5 -left-[25px] size-2 rounded-full bg-ink" />
                  <p><span className="font-medium">{ORDER_STATUS_LABELS[h.status]}</span>{!h.is_customer_visible && <span className="ml-2 text-xs text-stone">(internal)</span>}</p>
                  {h.note && <p className="text-xs text-ink/75">{h.note}</p>}
                  <p className="text-xs text-stone">{formatDateTime(h.created_at)} · {who(h.created_by)}</p>
                </li>
              ))}
            </ol>
          </Card>

          <Card title="Internal notes">
            <NoteForm action={addOrderNote.bind(null, o.id)} />
            <ul className="mt-5 space-y-3">
              {notes.map((n) => (
                <li key={n.id} className="border-l-2 border-hairline pl-3 text-sm">
                  <p className="whitespace-pre-line">{n.body}</p>
                  <p className="mt-1 text-xs text-stone">{who(n.author_id)} · {formatDateTime(n.created_at)}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Customer">
            <p className="font-medium">{o.customer_name}</p>
            <p className="text-sm"><a href={`mailto:${o.email}`} className="underline underline-offset-4">{o.email}</a></p>
            <p className="text-sm text-stone">{o.phone}</p>
            {o.user_id ? <Link href={`/admin/customers/${o.user_id}`} className="mt-2 inline-block text-xs underline">View customer profile</Link> : <p className="mt-2 text-xs text-stone">Guest checkout</p>}
            {o.gstin && <p className="mt-2 text-xs">GSTIN: <span className="font-mono">{o.gstin}</span></p>}
            {o.customer_note && <p className="mt-3 border-l-2 border-brass pl-3 text-sm italic">“{o.customer_note}”</p>}
          </Card>
          <Card title="Shipping address">
            <address className="text-sm leading-relaxed not-italic">{address(ship).map((l, k) => <span key={k} className="block">{l}</span>)}</address>
            {o.estimated_delivery_date && <p className="mt-2 text-xs text-stone">Promised by {formatDate(o.estimated_delivery_date)}</p>}
            {JSON.stringify(bill) !== JSON.stringify(ship) && (
              <>
                <h3 className="mt-4 mb-1 text-xs font-medium text-stone uppercase">Billing</h3>
                <address className="text-sm leading-relaxed not-italic">{address(bill).map((l, k) => <span key={k} className="block">{l}</span>)}</address>
              </>
            )}
          </Card>
          {next.length > 0 && (
            <Card title="Update status">
              <StatusForm action={advanceOrderStatus.bind(null, o.id)} options={next} />
            </Card>
          )}
          {canRefund && (
            <Card title="Refund">
              <p className="mb-2 text-sm">Refundable: <strong>{formatPricePrecise(refundable)}</strong>{pendingRefunds > 0 && <span className="text-xs text-stone"> ({formatPricePrecise(pendingRefunds)} pending)</span>}</p>
              <RefundForm action={issueRefund.bind(null, o.id)} refundableRupees={refundable / 100} provider={captured!.provider} />
            </Card>
          )}
          {CANCELLABLE.includes(o.status) && (
            <Card title="Cancel order">
              <CancelForm action={cancelOrderAsStaff.bind(null, o.id)} paid={o.payment_status === "paid"} />
            </Card>
          )}
          {o.reservation_expires_at && o.status === "pending_payment" && (
            <p className="text-xs text-stone">Stock reserved until {formatDateTime(o.reservation_expires_at)}; the order expires automatically if unpaid.</p>
          )}
        </div>
      </div>
    </>
  )
}
