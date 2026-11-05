import "server-only"

/**
 * CSV with RFC 4180 quoting. Cells that a spreadsheet would evaluate as a
 * formula (=, +, -, @, tab, CR) are prefixed with an apostrophe.
 */
export function toCsv<T extends Record<string, unknown>>(rows: T[], columns: { key: keyof T | ((r: T) => unknown); header: string }[]): string {
  const cell = (v: unknown) => {
    let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const head = columns.map((c) => cell(c.header)).join(",")
  const body = rows.map((r) => columns.map((c) => cell(typeof c.key === "function" ? c.key(r) : r[c.key])).join(","))
  return "﻿" + [head, ...body].join("\r\n")
}

export function csvResponse(csv: string, filename: string) {
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename.replace(/[^a-z0-9._-]/gi, "_")}"`,
      "Cache-Control": "private, no-store",
    },
  })
}

export const rupees = (paise: number | null | undefined) => (paise == null ? "" : (paise / 100).toFixed(2))
