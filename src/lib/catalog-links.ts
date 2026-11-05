export const PRICE_BANDS: { label: string; min?: number; max?: number }[] = [
  { label: "Under ₹10,000", max: 1_000_000 },
  { label: "₹10,000 – ₹25,000", min: 1_000_000, max: 2_500_000 },
  { label: "₹25,000 – ₹50,000", min: 2_500_000, max: 5_000_000 },
  { label: "₹50,000 – ₹1,00,000", min: 5_000_000, max: 10_000_000 },
  { label: "Above ₹1,00,000", min: 10_000_000 },
]

/** Listing URL for a price band; URL prices are in whole rupees. */
export function priceBandHref(b: { min?: number | null; max?: number | null }, base = "/art") {
  const p = new URLSearchParams()
  if (b.min) p.set("min", String(Math.round(b.min / 100)))
  if (b.max) p.set("max", String(Math.round(b.max / 100)))
  return `${base}?${p.toString()}`
}
