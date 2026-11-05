"use client"

import { Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"
import { formatNumber, formatPrice } from "@/lib/format"

/*
 * Single-series charts in the brand ink. One measure per chart (never a dual
 * axis), 4px rounded data ends, recessive grid, hover tooltip with the value
 * leading, and a table view so nothing depends on hovering or on colour.
 */

export type SeriesPoint = { label: string; value: number }
type Kind = "money" | "count"

const INK = "var(--ink)"

function compact(v: number, kind: Kind) {
  if (kind === "count") return formatNumber(v)
  const r = v / 100
  if (r >= 1e7) return `₹${(r / 1e7).toFixed(1)}Cr`
  if (r >= 1e5) return `₹${(r / 1e5).toFixed(1)}L`
  if (r >= 1e3) return `₹${Math.round(r / 1e3)}k`
  return `₹${Math.round(r)}`
}
const full = (v: number, kind: Kind) => (kind === "money" ? formatPrice(v) : formatNumber(v))

function Readout({ active, payload, label, kind, name }: { active?: boolean; payload?: { value?: number }[]; label?: string; kind: Kind; name: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="min-w-32 border border-hairline bg-white px-3 py-2 shadow-md">
      <p className="text-sm font-semibold tabular-nums text-ink">{full(Number(payload[0]!.value ?? 0), kind)}</p>
      <p className="text-xs text-stone">{name} · {label}</p>
    </div>
  )
}

function DataTable({ data, kind, name, labelHeader }: { data: SeriesPoint[]; kind: Kind; name: string; labelHeader: string }) {
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-stone hover:text-ink">View as table</summary>
      <div className="mt-2 max-h-64 overflow-y-auto border border-hairline">
        <table className="w-full">
          <thead className="bg-muted/50 text-left text-stone"><tr><th className="px-3 py-1.5 font-medium">{labelHeader}</th><th className="px-3 py-1.5 text-right font-medium">{name}</th></tr></thead>
          <tbody className="divide-y divide-hairline">
            {data.map((d) => <tr key={d.label}><td className="px-3 py-1.5">{d.label}</td><td className="px-3 py-1.5 text-right tabular-nums">{full(d.value, kind)}</td></tr>)}
          </tbody>
        </table>
      </div>
    </details>
  )
}

export function TimeBarChart({ data, kind, name, height = 240 }: { data: SeriesPoint[]; kind: Kind; name: string; height?: number }) {
  const config: ChartConfig = { value: { label: name, color: INK } }
  const tickEvery = Math.max(0, Math.ceil(data.length / 6) - 1)
  return (
    <div>
      <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barCategoryGap={data.length > 40 ? 1 : "18%"}>
          <CartesianGrid vertical={false} strokeDasharray="0" stroke="var(--hairline)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={tickEvery} tickMargin={8} tickFormatter={(v) => String(v).replace(/^w\/c /, "")} />
          <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={(v) => compact(Number(v), kind)} allowDecimals={false} />
          <Tooltip cursor={{ fill: "var(--muted)" }} content={(p) => <Readout active={p.active} payload={p.payload as unknown as { value?: number }[]} label={String(p.label ?? "")} kind={kind} name={name} />} />
          <Bar dataKey="value" fill={INK} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
      <DataTable data={data} kind={kind} name={name} labelHeader="Period" />
    </div>
  )
}

export function TimeLineChart({ data, kind, name, height = 240 }: { data: SeriesPoint[]; kind: Kind; name: string; height?: number }) {
  const config: ChartConfig = { value: { label: name, color: INK } }
  const tickEvery = Math.max(0, Math.ceil(data.length / 6) - 1)
  return (
    <div>
      <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 4 }}>
          <CartesianGrid vertical={false} stroke="var(--hairline)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={tickEvery} tickMargin={8} tickFormatter={(v) => String(v).replace(/^w\/c /, "")} />
          <YAxis tickLine={false} axisLine={false} width={40} tickFormatter={(v) => compact(Number(v), kind)} allowDecimals={false} />
          <Tooltip cursor={{ stroke: "var(--stone)", strokeWidth: 1 }} content={(p) => <Readout active={p.active} payload={p.payload as unknown as { value?: number }[]} label={String(p.label ?? "")} kind={kind} name={name} />} />
          <Line dataKey="value" type="linear" stroke={INK} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "var(--paper)", strokeWidth: 2, fill: INK }} isAnimationActive={false} />
        </LineChart>
      </ChartContainer>
      <DataTable data={data} kind={kind} name={name} labelHeader="Period" />
    </div>
  )
}

/** Ranked horizontal bars (category sales, funnel stages). */
export function RankBarChart({ data, kind, name, labelHeader = "Category" }: { data: SeriesPoint[]; kind: Kind; name: string; labelHeader?: string }) {
  const config: ChartConfig = { value: { label: name, color: INK } }
  const height = Math.max(120, data.length * 34 + 16)
  return (
    <div>
      <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 64, bottom: 4, left: 4 }} barCategoryGap={6}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={130} />
          <Tooltip cursor={{ fill: "var(--muted)" }} content={(p) => <Readout active={p.active} payload={p.payload as unknown as { value?: number }[]} label={String(p.label ?? "")} kind={kind} name={name} />} />
          <Bar
            dataKey="value"
            fill={INK}
            radius={[0, 4, 4, 0]}
            maxBarSize={22}
            isAnimationActive={false}
            label={{ position: "right", formatter: (v: unknown) => compact(Number(v), kind), fill: "var(--stone)", fontSize: 11 }}
          />
        </BarChart>
      </ChartContainer>
      <DataTable data={data} kind={kind} name={name} labelHeader={labelHeader} />
    </div>
  )
}
