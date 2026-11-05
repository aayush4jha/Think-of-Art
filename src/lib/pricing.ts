/**
 * Pricing engine — pure and deterministic, all amounts in integer paise.
 *
 * Used on the server for cart quotes and order creation (the order's stored
 * totals come from here, and place_order() re-verifies unit prices, stock and
 * coupon limits under row locks). Never trust a client-computed total.
 */
import type { Settings } from "./settings-schema"

export type DeliveryMethod = "standard" | "express"
export type PaymentMethodKind = "razorpay" | "cod" | "test"

export type PricingLine = {
  artworkId: string
  title: string
  unitPricePaise: number
  quantity: number
  categoryId: string
  /** Category GST override, else the default rate is used */
  gstRatePercent: number | null
}

export type PricingCoupon = {
  id: string
  code: string
  discountType: "percentage" | "fixed"
  /** percentage: 1..100, fixed: paise */
  discountValue: number
  maxDiscountPaise: number | null
  minCartPaise: number
  categoryId: string | null
}

export type PricingContext = {
  tax: Settings["tax"]
  shipping: Settings["shipping"]
  commerce: Settings["commerce"]
  deliveryMethod: DeliveryMethod
  paymentMethod?: PaymentMethodKind
  /** Shipping state decides CGST+SGST (same state as seller) vs IGST */
  shippingState?: string | null
}

export type QuoteLine = {
  artworkId: string
  quantity: number
  unitPricePaise: number
  lineSubtotalPaise: number
  discountPaise: number
  taxPaise: number
  taxRatePercent: number
}

export type Quote = {
  lines: QuoteLine[]
  subtotalPaise: number
  discountPaise: number
  shippingPaise: number
  codFeePaise: number
  taxPaise: number
  totalPaise: number
  pricesIncludeTax: boolean
  taxBreakdown: { kind: "intra_state" | "inter_state" | "none"; cgstPaise: number; sgstPaise: number; igstPaise: number; label: string }
  coupon: { code: string; id: string; discountPaise: number } | null
  couponError: string | null
  freeShippingRemainingPaise: number
  codAvailable: boolean
  expressAvailable: boolean
  errors: string[]
}

/** Split `amount` across `weights` proportionally, preserving the exact total (largest remainder). */
export function allocate(amount: number, weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + b, 0)
  if (amount <= 0 || total <= 0) return weights.map(() => 0)
  const raw = weights.map((w) => (amount * w) / total)
  const floors = raw.map(Math.floor)
  let remainder = amount - floors.reduce((a, b) => a + b, 0)
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac)
  for (const { i } of order) {
    if (remainder <= 0) break
    floors[i]! += 1
    remainder -= 1
  }
  return floors
}

export function couponDiscount(coupon: PricingCoupon, lines: Pick<PricingLine, "unitPricePaise" | "quantity" | "categoryId">[]) {
  const subtotal = lines.reduce((s, l) => s + l.unitPricePaise * l.quantity, 0)
  const eligible = lines.map((l) => !coupon.categoryId || l.categoryId === coupon.categoryId)
  const eligibleSubtotal = lines.reduce((s, l, i) => (eligible[i] ? s + l.unitPricePaise * l.quantity : s), 0)

  if (subtotal < coupon.minCartPaise) {
    return { discount: 0, eligible, error: `Add items worth ${Math.ceil((coupon.minCartPaise - subtotal) / 100).toLocaleString("en-IN")} more to use ${coupon.code}` }
  }
  if (eligibleSubtotal === 0) {
    return { discount: 0, eligible, error: `${coupon.code} does not apply to the items in your cart` }
  }
  let discount =
    coupon.discountType === "percentage"
      ? Math.floor((eligibleSubtotal * coupon.discountValue) / 100)
      : Math.min(coupon.discountValue, eligibleSubtotal)
  if (coupon.maxDiscountPaise != null) discount = Math.min(discount, coupon.maxDiscountPaise)
  return { discount: Math.max(0, discount), eligible, error: null as string | null }
}

export function computeQuote(lines: PricingLine[], coupon: PricingCoupon | null, ctx: PricingContext): Quote {
  const errors: string[] = []
  const subtotal = lines.reduce((s, l) => s + l.unitPricePaise * l.quantity, 0)

  // --- Discount --------------------------------------------------------------
  let discountTotal = 0
  let couponError: string | null = null
  let lineDiscounts = lines.map(() => 0)
  if (coupon && lines.length > 0) {
    const result = couponDiscount(coupon, lines)
    if (result.error) {
      couponError = result.error
    } else {
      discountTotal = result.discount
      lineDiscounts = allocate(
        discountTotal,
        lines.map((l, i) => (result.eligible[i] ? l.unitPricePaise * l.quantity : 0))
      )
    }
  }
  const netMerchandise = subtotal - discountTotal

  // --- Shipping --------------------------------------------------------------
  const { shipping } = ctx
  const qualifiesFree = shipping.free_shipping_threshold_paise > 0 && netMerchandise >= shipping.free_shipping_threshold_paise
  let shippingPaise = 0
  if (lines.length > 0) {
    if (ctx.deliveryMethod === "express") {
      if (!shipping.express_enabled) errors.push("Express delivery is not available")
      shippingPaise = shipping.express_fee_paise
    } else {
      shippingPaise = qualifiesFree ? 0 : shipping.standard_fee_paise
    }
  }

  // --- Tax -------------------------------------------------------------------
  const { tax } = ctx
  const inclusive = tax.prices_include_tax
  const taxLines = lines.map((l, i) => {
    const rate = tax.enabled ? (l.gstRatePercent ?? tax.default_rate_percent) : 0
    const net = l.unitPricePaise * l.quantity - lineDiscounts[i]!
    const taxPaise = rate === 0 ? 0 : inclusive ? Math.round((net * rate) / (100 + rate)) : Math.round((net * rate) / 100)
    return { rate, net, taxPaise }
  })
  let shippingTax = 0
  if (tax.enabled && tax.tax_shipping && shippingPaise > 0) {
    const r = tax.default_rate_percent
    shippingTax = inclusive ? Math.round((shippingPaise * r) / (100 + r)) : Math.round((shippingPaise * r) / 100)
  }
  const taxTotal = taxLines.reduce((s, t) => s + t.taxPaise, 0) + shippingTax

  // --- COD -------------------------------------------------------------------
  const preCodTotal = netMerchandise + shippingPaise + (inclusive ? 0 : taxTotal)
  const codAvailable = ctx.commerce.cod_enabled && preCodTotal <= ctx.commerce.cod_max_order_paise
  let codFeePaise = 0
  if (ctx.paymentMethod === "cod") {
    if (!codAvailable) errors.push("Cash on delivery is not available for this order")
    codFeePaise = ctx.commerce.cod_fee_paise
  }

  const totalPaise = preCodTotal + codFeePaise

  const quoteLines: QuoteLine[] = lines.map((l, i) => ({
    artworkId: l.artworkId,
    quantity: l.quantity,
    unitPricePaise: l.unitPricePaise,
    lineSubtotalPaise: l.unitPricePaise * l.quantity,
    discountPaise: lineDiscounts[i]!,
    taxPaise: taxLines[i]!.taxPaise,
    taxRatePercent: taxLines[i]!.rate,
  }))

  const sameState =
    !!ctx.shippingState && ctx.shippingState.trim().toLowerCase() === tax.seller_state.trim().toLowerCase()
  const cgst = sameState ? Math.floor(taxTotal / 2) : 0

  return {
    lines: quoteLines,
    subtotalPaise: subtotal,
    discountPaise: discountTotal,
    shippingPaise,
    codFeePaise,
    taxPaise: taxTotal,
    totalPaise,
    pricesIncludeTax: inclusive,
    taxBreakdown: {
      kind: !tax.enabled || taxTotal === 0 ? "none" : sameState ? "intra_state" : "inter_state",
      cgstPaise: cgst,
      sgstPaise: sameState ? taxTotal - cgst : 0,
      igstPaise: sameState ? 0 : taxTotal,
      label: tax.label,
    },
    coupon: coupon && !couponError ? { code: coupon.code, id: coupon.id, discountPaise: discountTotal } : null,
    couponError,
    freeShippingRemainingPaise: qualifiesFree ? 0 : Math.max(0, shipping.free_shipping_threshold_paise - netMerchandise),
    codAvailable,
    expressAvailable: shipping.express_enabled,
    errors,
  }
}
