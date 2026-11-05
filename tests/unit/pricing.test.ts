import { describe, expect, it } from "vitest"
import { allocate, computeQuote, type PricingContext, type PricingLine } from "@/lib/pricing"
import { DEFAULT_SETTINGS } from "@/lib/settings-schema"

const ctx = (over: Partial<PricingContext> = {}): PricingContext => ({
  tax: { ...DEFAULT_SETTINGS.tax, default_rate_percent: 12, prices_include_tax: true, seller_state: "Maharashtra" },
  shipping: { ...DEFAULT_SETTINGS.shipping, free_shipping_threshold_paise: 500_000, standard_fee_paise: 49_900, express_fee_paise: 129_900 },
  commerce: { ...DEFAULT_SETTINGS.commerce, cod_fee_paise: 5_000, cod_max_order_paise: 5_000_000 },
  deliveryMethod: "standard",
  ...over,
})

const line = (over: Partial<PricingLine> = {}): PricingLine => ({
  artworkId: "a1",
  title: "Monsoon",
  unitPricePaise: 1_120_000, // ₹11,200
  quantity: 1,
  categoryId: "paintings",
  gstRatePercent: null,
  ...over,
})

describe("allocate", () => {
  it("preserves the exact total", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33])
    expect(allocate(1001, [500, 300, 200]).reduce((a, b) => a + b, 0)).toBe(1001)
    expect(allocate(50, [0, 0])).toEqual([0, 0])
  })
})

describe("computeQuote", () => {
  it("extracts inclusive GST and splits CGST/SGST within the seller state", () => {
    const q = computeQuote([line()], null, ctx({ shippingState: "Maharashtra" }))
    expect(q.subtotalPaise).toBe(1_120_000)
    expect(q.taxPaise).toBe(120_000) // 11,200 × 12/112 = 1,200
    expect(q.taxBreakdown.kind).toBe("intra_state")
    expect(q.taxBreakdown.cgstPaise + q.taxBreakdown.sgstPaise).toBe(120_000)
    expect(q.shippingPaise).toBe(0) // above free-shipping threshold
    expect(q.totalPaise).toBe(1_120_000) // inclusive: tax is not added on top
  })

  it("uses IGST for other states and adds exclusive tax on top", () => {
    const q = computeQuote([line()], null, ctx({
      shippingState: "Karnataka",
      tax: { ...DEFAULT_SETTINGS.tax, default_rate_percent: 12, prices_include_tax: false, seller_state: "Maharashtra" },
    }))
    expect(q.taxBreakdown.kind).toBe("inter_state")
    expect(q.taxBreakdown.igstPaise).toBe(134_400)
    expect(q.totalPaise).toBe(1_120_000 + 134_400)
  })

  it("charges standard shipping below the free threshold, and express always", () => {
    const cheap = line({ unitPricePaise: 300_000 })
    expect(computeQuote([cheap], null, ctx()).shippingPaise).toBe(49_900)
    expect(computeQuote([cheap], null, ctx()).freeShippingRemainingPaise).toBe(200_000)
    expect(computeQuote([line()], null, ctx({ deliveryMethod: "express" })).shippingPaise).toBe(129_900)
  })

  it("applies a capped percentage coupon and allocates it across lines", () => {
    const q = computeQuote(
      [line({ artworkId: "a1", unitPricePaise: 600_000 }), line({ artworkId: "a2", unitPricePaise: 400_000 })],
      { id: "c1", code: "WELCOME10", discountType: "percentage", discountValue: 10, maxDiscountPaise: 80_000, minCartPaise: 0, categoryId: null },
      ctx()
    )
    expect(q.discountPaise).toBe(80_000) // 10% = 1,00,000 capped at 80,000
    expect(q.lines.map((l) => l.discountPaise)).toEqual([48_000, 32_000])
    expect(q.coupon?.code).toBe("WELCOME10")
  })

  it("restricts category coupons to eligible lines and enforces minimum cart", () => {
    const lines = [line({ artworkId: "a1", categoryId: "prints", unitPricePaise: 200_000 }), line({ artworkId: "a2", unitPricePaise: 800_000 })]
    const scoped = computeQuote(lines, { id: "c", code: "PRINTS", discountType: "fixed", discountValue: 500_000, maxDiscountPaise: null, minCartPaise: 0, categoryId: "prints" }, ctx())
    expect(scoped.discountPaise).toBe(200_000) // fixed amount capped at eligible subtotal
    expect(scoped.lines[1]!.discountPaise).toBe(0)

    const min = computeQuote(lines, { id: "c", code: "BIG", discountType: "fixed", discountValue: 100, maxDiscountPaise: null, minCartPaise: 5_000_000, categoryId: null }, ctx())
    expect(min.discountPaise).toBe(0)
    expect(min.couponError).toMatch(/Add items worth/)
  })

  it("adds the COD fee and blocks COD above the limit", () => {
    const ok = computeQuote([line()], null, ctx({ paymentMethod: "cod" }))
    expect(ok.codFeePaise).toBe(5_000)
    expect(ok.totalPaise).toBe(1_125_000)
    expect(ok.errors).toEqual([])

    const big = computeQuote([line({ unitPricePaise: 9_000_000 })], null, ctx({ paymentMethod: "cod" }))
    expect(big.codAvailable).toBe(false)
    expect(big.errors).toContain("Cash on delivery is not available for this order")
  })

  it("respects a category GST override and tax-disabled mode", () => {
    expect(computeQuote([line({ gstRatePercent: 5, unitPricePaise: 105_000 })], null, ctx()).taxPaise).toBe(5_000)
    const off = computeQuote([line()], null, ctx({ tax: { ...DEFAULT_SETTINGS.tax, enabled: false } }))
    expect(off.taxPaise).toBe(0)
    expect(off.taxBreakdown.kind).toBe("none")
  })
})
