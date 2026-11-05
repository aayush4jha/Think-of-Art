import "server-only"
import { connection } from "next/server"

export type RangePreset = "7d" | "30d" | "90d" | "month" | "custom"
export type DateRange = { preset: RangePreset; from: Date; to: Date; label: string; grain: "day" | "week" | "month"; fromParam: string; toParam: string }

const DAY = 86_400_000
const ymd = (d: Date) => d.toISOString().slice(0, 10)

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v
}

/** Parse ?range=7d|30d|90d|month or ?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive). Request-time only. */
export async function parseRange(sp: Record<string, string | string[] | undefined>, fallback: RangePreset = "30d"): Promise<DateRange> {
  await connection()
  const now = new Date()
  const endOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + DAY)
  const fromRaw = one(sp.from)
  const toRaw = one(sp.to)
  const preset = (one(sp.range) as RangePreset | undefined) ?? (fromRaw && toRaw ? "custom" : fallback)

  let from: Date
  let to = endOfToday
  let label: string
  if (preset === "custom" && fromRaw && toRaw && /^\d{4}-\d{2}-\d{2}$/.test(fromRaw) && /^\d{4}-\d{2}-\d{2}$/.test(toRaw)) {
    from = new Date(`${fromRaw}T00:00:00Z`)
    to = new Date(new Date(`${toRaw}T00:00:00Z`).getTime() + DAY)
    if (!(from < to) || to.getTime() - from.getTime() > 731 * DAY) {
      from = new Date(endOfToday.getTime() - 30 * DAY)
      to = endOfToday
    }
    label = `${from.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} – ${new Date(to.getTime() - DAY).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
  } else if (preset === "month") {
    from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    label = "This month"
  } else {
    const days = preset === "7d" ? 7 : preset === "90d" ? 90 : 30
    from = new Date(endOfToday.getTime() - days * DAY)
    label = `Last ${days} days`
  }
  const span = (to.getTime() - from.getTime()) / DAY
  const grain = span > 180 ? "month" : span > 62 ? "week" : "day"
  return { preset: preset === "custom" && !(fromRaw && toRaw) ? fallback : preset, from, to, label, grain, fromParam: ymd(from), toParam: ymd(new Date(to.getTime() - DAY)) }
}

/** The equally long period immediately before `r` (for deltas). */
export function previousPeriod(r: DateRange) {
  const len = r.to.getTime() - r.from.getTime()
  return { from: new Date(r.from.getTime() - len), to: r.from }
}

export function bucketLabel(bucket: string, grain: DateRange["grain"]) {
  const d = new Date(`${bucket}T00:00:00Z`)
  if (grain === "month") return d.toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" })
  const s = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })
  return grain === "week" ? `w/c ${s}` : s
}

