const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })
const inrPrecise = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 })
const number = new Intl.NumberFormat("en-IN")

/** ₹1,25,000 — paise in, whole rupees out (rounded). */
export function formatPrice(paise: number | null | undefined): string {
  if (paise == null) return "—"
  return inr.format(Math.round(paise) / 100)
}

/** ₹1,25,000.50 — for invoices, tax lines and refunds. */
export function formatPricePrecise(paise: number | null | undefined): string {
  if (paise == null) return "—"
  return inrPrecise.format(paise / 100)
}

export function formatNumber(value: number | null | undefined): string {
  return value == null ? "—" : number.format(value)
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100)
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100
}

export function formatDate(value: string | Date | null | undefined, opts?: Intl.DateTimeFormatOptions): string {
  if (!value) return "—"
  const d = typeof value === "string" ? new Date(value) : value
  return d.toLocaleDateString("en-IN", opts ?? { day: "numeric", month: "short", year: "numeric" })
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—"
  const d = typeof value === "string" ? new Date(value) : value
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
}

function trimNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "")
}

/** 60 × 90 cm (23.6 × 35.4 in) */
export function formatDimensions(w: number, h: number, d?: number | null, withInches = true): string {
  const cm = [w, h, d && d > 0 ? d : null].filter((x): x is number => x != null)
  const base = `${cm.map(trimNumber).join(" × ")} cm`
  if (!withInches) return base
  const inches = cm.map((x) => (x / 2.54).toFixed(1))
  return `${base} (${inches.join(" × ")} in)`
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`
}

export function initials(name: string | null | undefined): string {
  if (!name) return "?"
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("")
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
}

export function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`
}
