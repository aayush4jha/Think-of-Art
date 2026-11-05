import type { RawSearchParams } from "@/lib/catalog-params"

export const PAGE_SIZE = 25

/** Common list params for admin tables. */
export function listParams(sp: RawSearchParams, pageSize = PAGE_SIZE) {
  const str = (k: string) => {
    const v = sp[k]
    const s = (Array.isArray(v) ? v[0] : v)?.trim()
    return s ? s.slice(0, 120) : undefined
  }
  const page = Math.max(1, Math.min(1000, Number(str("page") ?? "1") || 1))
  return { str, page, from: (page - 1) * pageSize, to: page * pageSize - 1, pageSize }
}

/** Escape a user string for PostgREST ilike/or filters. */
export function ilikeTerm(q: string) {
  return `%${q.replace(/[%_,()\\"]/g, " ").trim()}%`
}

export const isUuid = (v: string | undefined) => !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
