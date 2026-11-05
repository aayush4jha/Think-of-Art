import type { ArtworkFilters } from "@/server/queries/catalog"
import { SORT_OPTIONS, type SortOption } from "./constants"

export type RawSearchParams = Record<string, string | string[] | undefined>

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const ORIENTATIONS = ["portrait", "landscape", "square", "panoramic"] as const
const SIZES = ["small", "medium", "large"] as const
const EDITIONS = ["original", "limited_edition", "open_edition"] as const

function list(sp: RawSearchParams, key: string): string[] {
  const v = sp[key]
  const arr = Array.isArray(v) ? v : v ? [v] : []
  return [...new Set(arr.flatMap((x) => x.split(",")).map((x) => x.trim().toLowerCase()).filter(Boolean))].slice(0, 20)
}

function one(sp: RawSearchParams, key: string): string | undefined {
  const v = sp[key]
  return (Array.isArray(v) ? v[0] : v)?.trim() || undefined
}

function rupees(v: string | undefined): number | undefined {
  if (!v) return undefined
  const n = Number(v.replace(/[^0-9.]/g, ""))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : undefined
}

export type CatalogState = { filters: ArtworkFilters; view: "grid" | "list" }

/** Parse and whitelist URL params into catalogue filters. Unknown values are dropped. */
export function parseCatalogParams(sp: RawSearchParams): CatalogState {
  const sort = one(sp, "sort")
  const page = Number(one(sp, "page") ?? "1")
  const framed = one(sp, "framed")
  return {
    view: one(sp, "view") === "list" ? "list" : "grid",
    filters: {
      q: one(sp, "q")?.slice(0, 100),
      styles: list(sp, "style").filter((s) => SLUG.test(s)),
      mediums: list(sp, "medium").filter((s) => SLUG.test(s)),
      subjects: list(sp, "subject").filter((s) => SLUG.test(s)),
      colors: list(sp, "color").filter((s) => SLUG.test(s)),
      orientations: list(sp, "orientation").filter((s): s is (typeof ORIENTATIONS)[number] => (ORIENTATIONS as readonly string[]).includes(s)),
      sizes: list(sp, "size").filter((s) => (SIZES as readonly string[]).includes(s)),
      editions: list(sp, "edition").filter((s): s is (typeof EDITIONS)[number] => (EDITIONS as readonly string[]).includes(s)),
      minPrice: rupees(one(sp, "min")),
      maxPrice: rupees(one(sp, "max")),
      framed: framed === "yes" ? true : framed === "no" ? false : undefined,
      available: one(sp, "available") === "1",
      featured: one(sp, "featured") === "1",
      newArrivals: one(sp, "new") === "1",
      sort: SORT_OPTIONS.some((o) => o.value === sort) ? (sort as SortOption) : "recommended",
      page: Number.isInteger(page) && page > 0 && page < 1000 ? page : 1,
      perPage: 24,
    },
  }
}

/** Count of user-applied filters (excluding sort, view, page and the search query). */
export function countActiveFilters(f: ArtworkFilters): number {
  return (
    (f.styles?.length ?? 0) + (f.mediums?.length ?? 0) + (f.subjects?.length ?? 0) +
    (f.colors?.length ?? 0) + (f.orientations?.length ?? 0) + (f.sizes?.length ?? 0) + (f.editions?.length ?? 0) +
    (f.minPrice || f.maxPrice ? 1 : 0) + (f.framed !== undefined ? 1 : 0) + (f.available ? 1 : 0) + (f.featured ? 1 : 0) + (f.newArrivals ? 1 : 0)
  )
}

/** Stable query string for a page number, preserving other params. */
export function withParam(sp: RawSearchParams, key: string, value: string | null): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) {
    if (k === key || v == null) continue
    for (const item of Array.isArray(v) ? v : [v]) p.append(k, item)
  }
  if (value != null) p.set(key, value)
  const s = p.toString()
  return s ? `?${s}` : ""
}
