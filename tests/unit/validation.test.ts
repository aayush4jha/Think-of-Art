import { describe, expect, it } from "vitest"
import { addressSchema, checkoutSchema } from "@/lib/validation/checkout"
import { isValidPinCode, normalizeIndianPhone, pinMatchesState } from "@/lib/india"
import { safeNext } from "@/lib/validation/auth"
import { countActiveFilters, parseCatalogParams, withParam } from "@/lib/catalog-params"
import { artworkInputSchema, deriveOrientation } from "@/lib/validation/artwork"
import { mapCourierStatus } from "@/server/services/shipments"

describe("India helpers", () => {
  it("validates PIN codes and their region", () => {
    expect(isValidPinCode("400054")).toBe(true)
    expect(isValidPinCode("040054")).toBe(false)
    expect(isValidPinCode("4000")).toBe(false)
    expect(pinMatchesState("400054", "Maharashtra")).toBe(true)
    expect(pinMatchesState("400054", "Kerala")).toBe(false)
    expect(pinMatchesState("900001", "Kerala")).toBe(true) // APO
  })
  it("normalises mobile numbers", () => {
    expect(normalizeIndianPhone("98765 43210")).toBe("+919876543210")
    expect(normalizeIndianPhone("+91-98765-43210")).toBe("+919876543210")
    expect(normalizeIndianPhone("09876543210")).toBe("+919876543210")
    expect(normalizeIndianPhone("12345 67890")).toBeNull()
  })
})

describe("checkout schema", () => {
  const address = { fullName: "A B", phone: "9876543210", line1: "12 Linking Road", city: "Mumbai", state: "Maharashtra", postalCode: "400054" }
  it("rejects a PIN code from another state", () => {
    const r = addressSchema.safeParse({ ...address, state: "Kerala" })
    expect(r.success).toBe(false)
  })
  it("requires accepting terms and validates GSTIN", () => {
    const base = { idempotencyKey: crypto.randomUUID(), email: "a@example.com", phone: "9876543210", fullName: "A B", shipping: address, billingSameAsShipping: true, deliveryMethod: "standard", paymentMethod: "cod" }
    expect(checkoutSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false)
    expect(checkoutSchema.safeParse({ ...base, acceptTerms: true, gstin: "BAD" }).success).toBe(false)
    expect(checkoutSchema.safeParse({ ...base, acceptTerms: true, gstin: "27AAPFU0939F1ZV" }).success).toBe(true)
  })
})

describe("redirect safety", () => {
  it("only allows same-site relative paths", () => {
    expect(safeNext("/account/orders")).toBe("/account/orders")
    expect(safeNext("https://evil.example")).toBe("/account")
    expect(safeNext("//evil.example")).toBe("/account")
    expect(safeNext("/\\evil.example")).toBe("/account")
    expect(safeNext(null, "/x")).toBe("/x")
  })
})

describe("catalog params", () => {
  it("whitelists filters and converts rupees to paise", () => {
    const { filters, view } = parseCatalogParams({ style: ["abstract", "DROP TABLE"], min: "10000", max: "50,000", orientation: "sideways", edition: ["original"], sort: "price_asc", view: "list", page: "3" })
    expect(filters.styles).toEqual(["abstract"])
    expect(filters.minPrice).toBe(1_000_000)
    expect(filters.maxPrice).toBe(5_000_000)
    expect(filters.orientations).toEqual([])
    expect(filters.editions).toEqual(["original"])
    expect(filters.sort).toBe("price_asc")
    expect(filters.page).toBe(3)
    expect(view).toBe("list")
    expect(countActiveFilters(filters)).toBe(3)
  })
  it("falls back on bad sort and page values", () => {
    const { filters } = parseCatalogParams({ sort: "evil", page: "-2" })
    expect(filters.sort).toBe("recommended")
    expect(filters.page).toBe(1)
  })
  it("builds pagination query strings", () => {
    expect(withParam({ style: ["a", "b"], page: "2" }, "page", "3")).toBe("?style=a&style=b&page=3")
    expect(withParam({ page: "2" }, "page", null)).toBe("")
  })
})

describe("artwork input", () => {
  const base = { title: "Monsoon", categoryId: crypto.randomUUID(), priceRupees: "45000", editionType: "original", widthCm: "90", heightCm: "120", isFramed: false, readyToHang: false, hasCertificate: true, shipsInDays: "5", stockQuantity: "1", maxPerOrder: "1", lowStockThreshold: "0", termIds: [], images: [] }
  it("converts rupees to paise and enforces original stock", () => {
    const ok = artworkInputSchema.parse(base)
    expect(ok.priceRupees).toBe(4_500_000)
    expect(artworkInputSchema.safeParse({ ...base, stockQuantity: "3" }).success).toBe(false)
  })
  it("requires sale price below price and an edition size for limited editions", () => {
    expect(artworkInputSchema.safeParse({ ...base, salePriceRupees: "50000" }).success).toBe(false)
    expect(artworkInputSchema.safeParse({ ...base, editionType: "limited_edition", stockQuantity: "10" }).success).toBe(false)
  })
  it("derives orientation", () => {
    expect(deriveOrientation(120, 60)).toBe("panoramic")
    expect(deriveOrientation(100, 80)).toBe("landscape")
    expect(deriveOrientation(60, 90)).toBe("portrait")
    expect(deriveOrientation(60, 60)).toBe("square")
  })
})

describe("courier status mapping", () => {
  it("maps Shiprocket labels", () => {
    expect(mapCourierStatus("DELIVERED").order).toBe("delivered")
    expect(mapCourierStatus("Out For Delivery").order).toBe("out_for_delivery")
    expect(mapCourierStatus("RTO Initiated").shipment).toBe("returned")
    expect(mapCourierStatus("In Transit").shipment).toBe("in_transit")
  })
})
