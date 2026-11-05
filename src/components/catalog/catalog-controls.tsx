"use client"

import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { createContext, useContext, useMemo, useState, useTransition } from "react"
import { Check, LayoutGrid, List, SlidersHorizontal, X } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { EDITION_LABELS, ORIENTATION_LABELS, SIZE_LABELS, SORT_OPTIONS } from "@/lib/constants"
import { formatNumber } from "@/lib/format"
import { PRICE_BANDS } from "@/lib/catalog-links"
import { cn } from "@/lib/utils"

type Term = { slug: string; name: string; hex_color?: string | null }
export type FacetOptions = {
  categories?: { slug: string; name: string }[]
  styles: Term[]
  mediums: Term[]
  subjects: Term[]
  colors: Term[]
}

// ---------------------------------------------------------------------------
// Navigation context: one transition shared by every control so results can dim
// ---------------------------------------------------------------------------
const Ctx = createContext<{ pending: boolean; update: (mut: (p: URLSearchParams) => void) => void } | null>(null)

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [pending, start] = useTransition()
  const value = useMemo(
    () => ({
      pending,
      update: (mut: (p: URLSearchParams) => void) => {
        const next = new URLSearchParams(params.toString())
        mut(next)
        next.delete("page")
        const qs = next.toString()
        start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }))
      },
    }),
    [pending, params, pathname, router]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

function useCatalog() {
  const c = useContext(Ctx)
  if (!c) throw new Error("Catalog controls must be inside <CatalogProvider>")
  return c
}

export function ResultsShell({ children }: { children: React.ReactNode }) {
  const { pending } = useCatalog()
  return (
    <div aria-busy={pending} className={cn("transition-opacity duration-200", pending && "pointer-events-none opacity-50")}>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Filter panel
// ---------------------------------------------------------------------------
function useToggle(key: string) {
  const params = useSearchParams()
  const { update } = useCatalog()
  const values = params.getAll(key).flatMap((v) => v.split(","))
  return {
    has: (v: string) => values.includes(v),
    toggle: (v: string) =>
      update((p) => {
        const cur = p.getAll(key).flatMap((x) => x.split(","))
        p.delete(key)
        const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]
        next.forEach((x) => p.append(key, x))
      }),
  }
}

function CheckList({ name, options }: { name: string; options: { value: string; label: string }[] }) {
  const t = useToggle(name)
  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState(false)
  const filtered = options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
  const shown = expanded || query ? filtered : filtered.slice(0, 8)
  return (
    <div className="space-y-1">
      {options.length > 10 && (
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" aria-label={`Search ${name}`} className="mb-2 h-9 w-full border border-hairline bg-white px-3 text-sm outline-none focus:border-ink" />
      )}
      {shown.map((o) => {
        const on = t.has(o.value)
        return (
          <button key={o.value} type="button" role="checkbox" aria-checked={on} onClick={() => t.toggle(o.value)} className="flex w-full items-center gap-2.5 py-1.5 text-left text-sm text-ink/85 hover:text-ink">
            <span className={cn("grid size-4 shrink-0 place-items-center border", on ? "border-ink bg-ink text-paper" : "border-ink/30 bg-white")}>
              {on && <Check className="size-3" strokeWidth={3} />}
            </span>
            {o.label}
          </button>
        )
      })}
      {!query && filtered.length > 8 && (
        <button type="button" onClick={() => setExpanded((e) => !e)} className="pt-1 text-xs font-medium underline underline-offset-4">
          {expanded ? "Show less" : `Show all ${filtered.length}`}
        </button>
      )}
    </div>
  )
}

function PriceFilter() {
  const params = useSearchParams()
  const { update } = useCatalog()
  const [min, setMin] = useState(params.get("min") ?? "")
  const [max, setMax] = useState(params.get("max") ?? "")
  const apply = (lo: string, hi: string) =>
    update((p) => {
      if (lo) p.set("min", lo)
      else p.delete("min")
      if (hi) p.set("max", hi)
      else p.delete("max")
    })
  return (
    <div className="space-y-3">
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          apply(min, max)
        }}
      >
        <label className="sr-only" htmlFor="price-min">Minimum price (₹)</label>
        <input id="price-min" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} placeholder="₹ Min" className="h-9 w-full border border-hairline bg-white px-2.5 text-sm outline-none focus:border-ink" />
        <span className="text-stone">–</span>
        <label className="sr-only" htmlFor="price-max">Maximum price (₹)</label>
        <input id="price-max" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} placeholder="₹ Max" className="h-9 w-full border border-hairline bg-white px-2.5 text-sm outline-none focus:border-ink" />
        <Button type="submit" size="sm" variant="outline" className="h-9 shrink-0 px-3">Go</Button>
      </form>
      <div className="flex flex-wrap gap-1.5">
        {PRICE_BANDS.map((b) => {
          const lo = b.min ? String(b.min / 100) : ""
          const hi = b.max ? String(b.max / 100) : ""
          const on = (params.get("min") ?? "") === lo && (params.get("max") ?? "") === hi
          return (
            <button key={b.label} type="button" onClick={() => { setMin(lo); setMax(hi); apply(lo, hi) }} className={cn("border px-2.5 py-1 text-xs", on ? "border-ink bg-ink text-paper" : "border-hairline bg-white hover:border-ink")}>
              {b.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Swatches({ colors }: { colors: Term[] }) {
  const t = useToggle("color")
  return (
    <div className="grid grid-cols-5 gap-2.5">
      {colors.map((c) => {
        const on = t.has(c.slug)
        return (
          <button key={c.slug} type="button" role="checkbox" aria-checked={on} aria-label={c.name} title={c.name} onClick={() => t.toggle(c.slug)} className="group flex flex-col items-center gap-1">
            <span className={cn("size-8 rounded-full border border-ink/15 ring-offset-2 ring-offset-paper transition", on && "ring-2 ring-ink")} style={{ background: c.hex_color ?? "#ccc" }} />
            <span className="text-[10.5px] text-stone">{c.name}</span>
          </button>
        )
      })}
    </div>
  )
}

function Flag({ name, value, label }: { name: string; value: string; label: string }) {
  const params = useSearchParams()
  const { update } = useCatalog()
  const on = params.get(name) === value
  return (
    <label className="flex items-center justify-between gap-3 py-1.5 text-sm">
      {label}
      <Switch checked={on} onCheckedChange={(c) => update((p) => (c ? p.set(name, value) : p.delete(name)))} />
    </label>
  )
}

function FramingFilter() {
  const params = useSearchParams()
  const { update } = useCatalog()
  const cur = params.get("framed") ?? ""
  return (
    <div className="flex gap-1.5">
      {[["", "Any"], ["yes", "Framed"], ["no", "Unframed"]].map(([v, l]) => (
        <button key={v} type="button" onClick={() => update((p) => (v ? p.set("framed", v) : p.delete("framed")))} className={cn("flex-1 border px-2 py-1.5 text-xs", cur === v ? "border-ink bg-ink text-paper" : "border-hairline bg-white hover:border-ink")}>
          {l}
        </button>
      ))}
    </div>
  )
}

export function FilterPanel({ facets, hide = [] }: { facets: FacetOptions; hide?: string[] }) {
  const sections: { key: string; title: string; node: React.ReactNode }[] = [
    { key: "price", title: "Price", node: <PriceFilter /> },
    { key: "edition", title: "Original or print", node: <CheckList name="edition" options={Object.entries(EDITION_LABELS).map(([value, label]) => ({ value, label }))} /> },
    ...(facets.categories?.length ? [{ key: "category", title: "Category", node: <CategoryLinks categories={facets.categories} /> }] : []),
    { key: "style", title: "Style", node: <CheckList name="style" options={facets.styles.map((t) => ({ value: t.slug, label: t.name }))} /> },
    { key: "medium", title: "Medium", node: <CheckList name="medium" options={facets.mediums.map((t) => ({ value: t.slug, label: t.name }))} /> },
    { key: "subject", title: "Subject", node: <CheckList name="subject" options={facets.subjects.map((t) => ({ value: t.slug, label: t.name }))} /> },
    { key: "color", title: "Colour", node: <Swatches colors={facets.colors} /> },
    { key: "orientation", title: "Orientation", node: <CheckList name="orientation" options={Object.entries(ORIENTATION_LABELS).map(([value, label]) => ({ value, label }))} /> },
    { key: "size", title: "Size", node: <CheckList name="size" options={Object.entries(SIZE_LABELS).map(([value, label]) => ({ value, label }))} /> },
    { key: "framed", title: "Framing", node: <FramingFilter /> },
    {
      key: "more",
      title: "Availability & more",
      node: (
        <div>
          <Flag name="available" value="1" label="Available to buy" />
          <Flag name="new" value="1" label="New arrivals" />
          <Flag name="featured" value="1" label="Featured works" />
        </div>
      ),
    },
  ].filter((s) => !hide.includes(s.key))

  return (
    <Accordion type="multiple" defaultValue={["price", "edition", "style", "medium"]} className="w-full">
      {sections.map((s) => (
        <AccordionItem key={s.key} value={s.key}>
          <AccordionTrigger className="py-4 text-[13px] font-medium tracking-[0.04em] uppercase hover:no-underline">{s.title}</AccordionTrigger>
          <AccordionContent className="pb-5">{s.node}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}

function CategoryLinks({ categories }: { categories: { slug: string; name: string }[] }) {
  const params = useSearchParams()
  const qs = params.toString()
  return (
    <ul className="space-y-1.5">
      {categories.map((c) => (
        <li key={c.slug}>
          <Link href={`/art/${c.slug}${qs ? `?${qs}` : ""}`} className="text-sm text-ink/85 hover:text-ink hover:underline underline-offset-4">{c.name}</Link>
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------
export function CatalogToolbar({ total, facets, activeCount, hide }: { total: number; facets: FacetOptions; activeCount: number; hide?: string[] }) {
  const params = useSearchParams()
  const { update } = useCatalog()
  const view = params.get("view") === "list" ? "list" : "grid"
  return (
    <div className="flex items-center gap-3 border-y border-hairline py-3">
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" size="sm" className="lg:hidden">
            <SlidersHorizontal /> Filters{activeCount > 0 && ` (${activeCount})`}
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[90vw] max-w-sm gap-0 bg-paper p-0">
          <SheetHeader className="border-b border-hairline px-5 py-4">
            <SheetTitle className="font-display text-2xl font-medium">Filters</SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-5">
            <FilterPanel facets={facets} hide={hide} />
          </div>
          <SheetFooter className="border-t border-hairline p-4">
            <SheetTrigger asChild><Button className="w-full">Show {formatNumber(total)} results</Button></SheetTrigger>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <p className="text-sm text-stone" aria-live="polite">{formatNumber(total)} {total === 1 ? "artwork" : "artworks"}</p>
      <div className="ml-auto flex items-center gap-2">
        <label htmlFor="sort" className="hidden text-sm text-stone sm:block">Sort</label>
        <Select value={params.get("sort") ?? "recommended"} onValueChange={(v) => update((p) => (v === "recommended" ? p.delete("sort") : p.set("sort", v)))}>
          <SelectTrigger id="sort" size="sm" className="w-[11.5rem]"><SelectValue /></SelectTrigger>
          <SelectContent align="end">
            {SORT_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="hidden items-center border border-hairline sm:flex" role="group" aria-label="View">
          {(["grid", "list"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} aria-label={`${v} view`} onClick={() => update((p) => (v === "grid" ? p.delete("view") : p.set("view", v)))} className={cn("grid size-9 place-items-center", view === v ? "bg-ink text-paper" : "text-stone hover:text-ink")}>
              {v === "grid" ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function ActiveFilters({ facets }: { facets: FacetOptions }) {
  const params = useSearchParams()
  const { update } = useCatalog()
  const lookup: Record<string, Record<string, string>> = {
    style: Object.fromEntries(facets.styles.map((t) => [t.slug, t.name])),
    medium: Object.fromEntries(facets.mediums.map((t) => [t.slug, t.name])),
    subject: Object.fromEntries(facets.subjects.map((t) => [t.slug, t.name])),
    color: Object.fromEntries(facets.colors.map((t) => [t.slug, t.name])),
    edition: EDITION_LABELS,
    orientation: ORIENTATION_LABELS,
    size: Object.fromEntries(Object.entries(SIZE_LABELS).map(([k, v]) => [k, v.split(" ·")[0]!])),
  }
  const chips: { key: string; value: string; label: string }[] = []
  for (const key of Object.keys(lookup)) {
    for (const v of params.getAll(key).flatMap((x) => x.split(","))) chips.push({ key, value: v, label: lookup[key]![v] ?? v })
  }
  const min = params.get("min"), max = params.get("max")
  if (min || max) chips.push({ key: "price", value: "", label: min && max ? `₹${min}–₹${max}` : min ? `From ₹${min}` : `Up to ₹${max}` })
  if (params.get("framed")) chips.push({ key: "framed", value: "", label: params.get("framed") === "yes" ? "Framed" : "Unframed" })
  if (params.get("available")) chips.push({ key: "available", value: "", label: "Available" })
  if (params.get("new")) chips.push({ key: "new", value: "", label: "New arrivals" })
  if (params.get("featured")) chips.push({ key: "featured", value: "", label: "Featured" })
  if (chips.length === 0) return null

  const remove = (c: (typeof chips)[number]) =>
    update((p) => {
      if (c.key === "price") {
        p.delete("min")
        p.delete("max")
      } else if (!c.value) p.delete(c.key)
      else {
        const rest = p.getAll(c.key).flatMap((x) => x.split(",")).filter((x) => x !== c.value)
        p.delete(c.key)
        rest.forEach((x) => p.append(c.key, x))
      }
    })

  return (
    <div className="flex flex-wrap items-center gap-2 pt-4">
      {chips.map((c) => (
        <button key={`${c.key}:${c.value}`} type="button" onClick={() => remove(c)} className="inline-flex h-8 items-center gap-1.5 border border-hairline bg-white pr-2 pl-3 text-xs hover:border-ink" aria-label={`Remove filter ${c.label}`}>
          {c.label} <X className="size-3.5" />
        </button>
      ))}
      <button
        type="button"
        onClick={() => update((p) => [...p.keys()].filter((k) => !["q", "sort", "view"].includes(k)).forEach((k) => p.delete(k)))}
        className="ml-1 text-xs font-medium underline underline-offset-4"
      >
        Clear all
      </button>
    </div>
  )
}
