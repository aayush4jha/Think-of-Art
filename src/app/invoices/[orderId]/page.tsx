import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createAdminClient } from "@/lib/supabase/admin"
import { canAccessOrder } from "@/server/services/orders"
import { getSettings } from "@/server/settings"
import { amountInWords } from "@/components/admin/sales/amount-in-words"
import { PrintButton } from "@/components/admin/sales/print-button"
import { PAYMENT_METHOD_LABELS } from "@/lib/constants"
import { formatDate, formatPricePrecise } from "@/lib/format"

export const metadata: Metadata = { title: "Tax invoice", robots: { index: false, follow: false } }

/** HSN placeholders by category — confirm the correct codes with your tax advisor. */
const HSN: Record<string, string> = {
  paintings: "9701", "traditional-art": "9701", "folk-art": "9701", drawings: "9701",
  sculptures: "9703", prints: "4911", photography: "4911", "digital-art": "4911",
}

export default function InvoicePage(props: PageProps<"/invoices/[orderId]">) {
  return (
    <Suspense fallback={<div className="p-10 text-sm text-stone">Preparing invoice…</div>}>
      <Invoice {...props} />
    </Suspense>
  )
}

async function Invoice({ params, searchParams }: PageProps<"/invoices/[orderId]">) {
  const { orderId } = await params
  const sp = await searchParams
  const token = typeof sp.token === "string" ? sp.token : null
  if (!/^[0-9a-f-]{36}$/.test(orderId) || !(await canAccessOrder(orderId, token))) notFound()

  const db = createAdminClient()
  const [{ data: o }, settings] = await Promise.all([
    db.from("orders").select("*, order_items(*, artwork:artworks(category:categories(slug)))").eq("id", orderId).maybeSingle(),
    getSettings(),
  ])
  if (!o) notFound()
  if (["pending_payment", "expired", "payment_failed"].includes(o.status)) {
    return <div className="mx-auto max-w-xl p-10 text-center text-sm">An invoice is issued once the order is confirmed.</div>
  }

  const g = settings.general
  const tax = o.tax_breakdown as { kind?: string; cgstPaise?: number; sgstPaise?: number; igstPaise?: number; label?: string }
  const ship = o.shipping_address as Record<string, string | null>
  const bill = o.billing_address as Record<string, string | null>
  const inclusive = o.prices_include_tax
  const lines = o.order_items.map((i) => {
    const net = i.line_subtotal_paise - i.discount_paise
    const taxable = inclusive ? net - i.tax_paise : net
    return { ...i, hsn: HSN[i.artwork?.category?.slug ?? ""] ?? "9701", taxable, lineTotal: taxable + i.tax_paise }
  })
  const itemTax = lines.reduce((s, l) => s + l.tax_paise, 0)
  const shippingTax = o.tax_paise - itemTax
  const shippingTaxable = o.shipping_paise - (inclusive ? Math.max(0, shippingTax) : 0)
  const taxableTotal = lines.reduce((s, l) => s + l.taxable, 0) + shippingTaxable + o.cod_fee_paise
  const intra = tax.kind === "intra_state"
  const addr = (a: Record<string, string | null>) => [a.full_name, a.line1, a.line2, `${a.city ?? ""}, ${a.state ?? ""} ${a.postal_code ?? ""}`, a.phone].filter(Boolean)

  return (
    <div className="min-h-dvh bg-wall/50 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[820px] justify-end gap-2 px-4 print:hidden">
        <PrintButton />
      </div>
      <article className="mx-auto max-w-[820px] bg-white p-8 text-[13px] leading-relaxed text-ink shadow-sm sm:p-12 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-ink pb-6">
          <div>
            <p className="font-display text-3xl">{g.site_name}</p>
            <p className="mt-2 text-stone">{g.legal_name || g.site_name}</p>
            {g.address && <p className="max-w-xs whitespace-pre-line text-stone">{g.address}</p>}
            <p className="text-stone">{g.support_email}{g.support_phone ? ` · ${g.support_phone}` : ""}</p>
            <p className="mt-1">GSTIN: <span className="font-mono">{g.gstin || "Not configured"}</span></p>
          </div>
          <div className="text-right">
            <h1 className="text-lg font-semibold tracking-wide uppercase">Tax invoice</h1>
            <dl className="mt-2 space-y-0.5">
              <div><dt className="inline text-stone">Invoice no. </dt><dd className="inline font-mono">INV-{o.order_number}</dd></div>
              <div><dt className="inline text-stone">Order no. </dt><dd className="inline font-mono">{o.order_number}</dd></div>
              <div><dt className="inline text-stone">Invoice date </dt><dd className="inline">{formatDate(o.confirmed_at ?? o.placed_at)}</dd></div>
              <div><dt className="inline text-stone">Payment </dt><dd className="inline">{PAYMENT_METHOD_LABELS[o.payment_method]}{o.payment_method === "test" && " (TEST — not a real payment)"}</dd></div>
            </dl>
          </div>
        </header>

        <section className="grid gap-6 border-b border-hairline py-6 sm:grid-cols-3">
          <div><p className="mb-1 text-[11px] tracking-wider text-stone uppercase">Billed to</p>{addr(bill).map((l, k) => <p key={k}>{l}</p>)}{o.gstin && <p className="mt-1">GSTIN: <span className="font-mono">{o.gstin}</span></p>}</div>
          <div><p className="mb-1 text-[11px] tracking-wider text-stone uppercase">Shipped to</p>{addr(ship).map((l, k) => <p key={k}>{l}</p>)}</div>
          <div><p className="mb-1 text-[11px] tracking-wider text-stone uppercase">Place of supply</p><p>{ship.state}</p><p className="mt-2 text-stone">{intra ? "Intra-state supply (CGST + SGST)" : "Inter-state supply (IGST)"}</p></div>
        </section>

        <table className="mt-6 w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="border-b border-ink text-left text-[11px] tracking-wider uppercase">
              <th className="py-2 pr-2">#</th><th className="py-2 pr-2">Description</th><th className="py-2 pr-2">HSN</th><th className="py-2 pr-2 text-right">Qty</th>
              <th className="py-2 pr-2 text-right">Taxable value</th><th className="py-2 pr-2 text-right">GST</th><th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, k) => (
              <tr key={l.id} className="border-b border-hairline align-top">
                <td className="py-2 pr-2">{k + 1}</td>
                <td className="py-2 pr-2">{l.title}{l.discount_paise ? <span className="block text-[11px] text-stone">Discount {formatPricePrecise(l.discount_paise)}</span> : null}</td>
                <td className="py-2 pr-2 font-mono">{l.hsn}</td>
                <td className="py-2 pr-2 text-right">{l.quantity}</td>
                <td className="py-2 pr-2 text-right tabular-nums">{formatPricePrecise(l.taxable)}</td>
                <td className="py-2 pr-2 text-right tabular-nums">{formatPricePrecise(l.tax_paise)}<span className="block text-[11px] text-stone">{Number(l.tax_rate_percent)}%</span></td>
                <td className="py-2 text-right tabular-nums">{formatPricePrecise(l.lineTotal)}</td>
              </tr>
            ))}
            {o.shipping_paise > 0 && (
              <tr className="border-b border-hairline"><td /><td className="py-2 pr-2">Shipping & insurance ({o.delivery_method})</td><td className="py-2 pr-2 font-mono">9965</td><td className="py-2 pr-2 text-right">1</td><td className="py-2 pr-2 text-right tabular-nums">{formatPricePrecise(shippingTaxable)}</td><td className="py-2 pr-2 text-right tabular-nums">{formatPricePrecise(Math.max(0, shippingTax))}</td><td className="py-2 text-right tabular-nums">{formatPricePrecise(o.shipping_paise + (inclusive ? 0 : Math.max(0, shippingTax)))}</td></tr>
            )}
            {o.cod_fee_paise > 0 && (
              <tr className="border-b border-hairline"><td /><td className="py-2 pr-2">Cash on delivery handling</td><td /><td className="py-2 pr-2 text-right">1</td><td className="py-2 pr-2 text-right tabular-nums">{formatPricePrecise(o.cod_fee_paise)}</td><td className="py-2 pr-2 text-right">—</td><td className="py-2 text-right tabular-nums">{formatPricePrecise(o.cod_fee_paise)}</td></tr>
            )}
          </tbody>
        </table>

        <section className="mt-6 flex flex-wrap justify-between gap-6">
          <p className="max-w-sm text-stone"><span className="block text-[11px] tracking-wider uppercase">Amount in words</span>{amountInWords(o.total_paise)}</p>
          <dl className="w-full max-w-xs space-y-1">
            <div className="flex justify-between"><dt className="text-stone">Total taxable value</dt><dd className="tabular-nums">{formatPricePrecise(taxableTotal)}</dd></div>
            {intra ? (
              <>
                <div className="flex justify-between"><dt className="text-stone">CGST</dt><dd className="tabular-nums">{formatPricePrecise(tax.cgstPaise ?? 0)}</dd></div>
                <div className="flex justify-between"><dt className="text-stone">SGST</dt><dd className="tabular-nums">{formatPricePrecise(tax.sgstPaise ?? 0)}</dd></div>
              </>
            ) : (
              <div className="flex justify-between"><dt className="text-stone">IGST</dt><dd className="tabular-nums">{formatPricePrecise(tax.igstPaise ?? o.tax_paise)}</dd></div>
            )}
            {o.discount_paise > 0 && <div className="flex justify-between text-xs text-stone"><dt>Includes discount ({o.coupon_code})</dt><dd>{formatPricePrecise(o.discount_paise)}</dd></div>}
            <div className="flex justify-between border-t border-ink pt-2 text-base font-semibold"><dt>Invoice total</dt><dd className="tabular-nums">{formatPricePrecise(o.total_paise)}</dd></div>
            {o.refunded_paise > 0 && <div className="flex justify-between text-xs"><dt>Refunded</dt><dd>{formatPricePrecise(o.refunded_paise)}</dd></div>}
          </dl>
        </section>

        <footer className="mt-10 border-t border-hairline pt-4 text-[11px] text-stone">
          <p>{inclusive ? "Prices are inclusive of GST." : "GST charged in addition to listed prices."} HSN/SAC codes shown are indicative. This is a computer-generated invoice and does not require a signature.</p>
          {!g.gstin && <p className="mt-1 text-destructive print:text-ink">Seller GSTIN is not configured in Settings — this document is not a valid tax invoice until it is.</p>}
        </footer>
      </article>
    </div>
  )
}
