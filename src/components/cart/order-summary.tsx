import type { Quote } from "@/lib/pricing"
import { formatPrice, formatPricePrecise } from "@/lib/format"

export function OrderSummaryLines({ quote, shippingKnown = true }: { quote: Quote; shippingKnown?: boolean }) {
  const row = (label: React.ReactNode, value: React.ReactNode, muted = false) => (
    <div className={muted ? "flex justify-between text-xs text-stone" : "flex justify-between"}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
  return (
    <dl className="space-y-2.5 text-sm">
      {row("Subtotal", formatPrice(quote.subtotalPaise))}
      {quote.discountPaise > 0 && row(<>Discount {quote.coupon && <span className="text-stone">({quote.coupon.code})</span>}</>, <span className="text-success">− {formatPrice(quote.discountPaise)}</span>)}
      {row("Shipping", quote.shippingPaise === 0 ? "Free" : `${formatPrice(quote.shippingPaise)}${shippingKnown ? "" : "*"}`)}
      {quote.codFeePaise > 0 && row("Cash on delivery fee", formatPrice(quote.codFeePaise))}
      {!quote.pricesIncludeTax && quote.taxPaise > 0 && row(quote.taxBreakdown.label, formatPricePrecise(quote.taxPaise))}
      <div className="flex justify-between border-t border-hairline pt-3 text-base font-medium">
        <dt>Total</dt>
        <dd className="tabular-nums">{formatPrice(quote.totalPaise)}</dd>
      </div>
      {quote.pricesIncludeTax && quote.taxPaise > 0 && row(
        quote.taxBreakdown.kind === "intra_state"
          ? `Includes ${quote.taxBreakdown.label} (CGST ${formatPricePrecise(quote.taxBreakdown.cgstPaise)} + SGST ${formatPricePrecise(quote.taxBreakdown.sgstPaise)})`
          : `Includes ${quote.taxBreakdown.label}`,
        formatPricePrecise(quote.taxPaise),
        true
      )}
    </dl>
  )
}
