import Link from "next/link"
import { cn } from "@/lib/utils"
import type { DateRange } from "./range"

const PRESETS: [string, string][] = [["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"], ["month", "This month"]]

/** Date-range filter: presets first, then a custom range (plain GET form, works without JS). */
export function RangeBar({ basePath, range, extra }: { basePath: string; range: DateRange; extra?: Record<string, string> }) {
  const qs = (p: Record<string, string>) => `${basePath}?${new URLSearchParams({ ...extra, ...p }).toString()}`
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <div className="flex border border-hairline bg-white" role="group" aria-label="Date range">
        {PRESETS.map(([k, l]) => (
          <Link key={k} href={qs({ range: k })} aria-current={range.preset === k ? "true" : undefined} className={cn("px-3 py-2 text-xs font-medium", range.preset === k ? "bg-ink text-paper" : "text-ink/75 hover:text-ink")}>
            {l}
          </Link>
        ))}
      </div>
      <form action={basePath} className="flex flex-wrap items-center gap-1.5 text-xs">
        {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <input type="hidden" name="range" value="custom" />
        <label className="sr-only" htmlFor="range-from">From</label>
        <input id="range-from" type="date" name="from" defaultValue={range.fromParam} className="h-8 border border-hairline bg-white px-2" />
        <span className="text-stone">to</span>
        <label className="sr-only" htmlFor="range-to">To</label>
        <input id="range-to" type="date" name="to" defaultValue={range.toParam} className="h-8 border border-hairline bg-white px-2" />
        <button type="submit" className="h-8 border border-ink px-3 font-medium">Apply</button>
      </form>
      <span className="text-xs text-stone">{range.label}</span>
    </div>
  )
}
