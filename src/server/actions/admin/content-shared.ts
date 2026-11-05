import "server-only"
import { createClient } from "@/lib/supabase/server"

type Reorderable = "homepage_sections" | "homepage_banners" | "testimonials" | "faqs"
type Row = { id: string; sort_order: number } & Record<string, unknown>
type Loose = {
  from: (t: string) => {
    select: (c: string) => LooseQuery
    update: (v: Record<string, unknown>) => { eq: (c: string, v: string) => PromiseLike<unknown> }
  }
}
type LooseQuery = PromiseLike<{ data: Row[] | null }> & {
  eq: (c: string, v: string) => LooseQuery
  order: (c: string, o?: { ascending?: boolean }) => LooseQuery
  limit: (n: number) => LooseQuery
}

/** Swap an item with its neighbour (optionally within a scope column) and renumber densely. */
export async function reorderRows(table: Reorderable, id: string, dir: "up" | "down", scopeCol?: "placement" | "category") {
  // Generic over several tables, so use a structurally typed view of the client
  const db = (await createClient()) as unknown as Loose
  let scopeVal: string | undefined
  if (scopeCol) {
    const { data } = await db.from(table).select(scopeCol).eq("id", id)
    scopeVal = data?.[0]?.[scopeCol] as string | undefined
  }
  let q = db.from(table).select("id, sort_order").order("sort_order")
  if (scopeCol && scopeVal) q = q.eq(scopeCol, scopeVal)
  const { data } = await q
  const list = [...(data ?? [])]
  const i = list.findIndex((r) => r.id === id)
  const j = dir === "up" ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j]!, list[i]!]
  await Promise.all(list.map((r, k) => (r.sort_order === (k + 1) * 10 ? null : db.from(table).update({ sort_order: (k + 1) * 10 }).eq("id", r.id))))
}

export async function nextSortOrder(table: Reorderable, scope?: { col: "placement" | "category"; val: string }) {
  const db = (await createClient()) as unknown as Loose
  let q = db.from(table).select("sort_order").order("sort_order", { ascending: false }).limit(1)
  if (scope) q = q.eq(scope.col, scope.val)
  const { data } = await q
  return (data?.[0]?.sort_order ?? 0) + 10
}
