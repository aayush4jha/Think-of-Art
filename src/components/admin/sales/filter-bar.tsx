import Link from "next/link"

type Option = { value: string; label: string }

/** GET filter form (works without JavaScript); one row above the content it scopes. */
export function FilterBar({ basePath, values, search, selects = [], dates, toggles = [], exportHref }: {
  basePath: string
  values: Record<string, string | undefined>
  search?: { name: string; placeholder: string }
  selects?: { name: string; label: string; options: Option[] }[]
  dates?: boolean
  toggles?: { name: string; label: string }[]
  exportHref?: string
}) {
  return (
    <form action={basePath} className="mb-5 flex flex-wrap items-end gap-2 text-sm">
      {search && (
        <div className="min-w-56 flex-1">
          <label htmlFor={`f-${search.name}`} className="sr-only">Search</label>
          <input id={`f-${search.name}`} name={search.name} defaultValue={values[search.name] ?? ""} placeholder={search.placeholder} className="h-9 w-full border border-hairline bg-white px-3 outline-none focus:border-ink" />
        </div>
      )}
      {selects.map((s) => (
        <div key={s.name}>
          <label htmlFor={`f-${s.name}`} className="mb-1 block text-[11px] text-stone">{s.label}</label>
          <select id={`f-${s.name}`} name={s.name} defaultValue={values[s.name] ?? ""} className="h-9 border border-hairline bg-white px-2">
            <option value="">All</option>
            {s.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      ))}
      {dates && (
        <>
          <div><label htmlFor="f-from" className="mb-1 block text-[11px] text-stone">From</label><input id="f-from" type="date" name="from" defaultValue={values.from ?? ""} className="h-9 border border-hairline bg-white px-2" /></div>
          <div><label htmlFor="f-to" className="mb-1 block text-[11px] text-stone">To</label><input id="f-to" type="date" name="to" defaultValue={values.to ?? ""} className="h-9 border border-hairline bg-white px-2" /></div>
        </>
      )}
      {toggles.map((t) => (
        <label key={t.name} className="flex h-9 items-center gap-2 border border-hairline bg-white px-3">
          <input type="checkbox" name={t.name} value="1" defaultChecked={values[t.name] === "1"} /> {t.label}
        </label>
      ))}
      <button type="submit" className="h-9 bg-ink px-4 text-xs font-medium text-paper">Filter</button>
      <Link href={basePath} className="h-9 px-2 text-xs leading-9 text-stone hover:text-ink">Reset</Link>
      {exportHref && <a href={exportHref} className="ml-auto h-9 border border-ink px-3 text-xs leading-9 font-medium">Export CSV</a>}
    </form>
  )
}

export function spValue(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v
  return s?.trim() ? s.trim().slice(0, 120) : undefined
}

export function pageNumber(v: string | string[] | undefined) {
  const n = Number(spValue(v) ?? "1")
  return Number.isInteger(n) && n > 0 && n < 10000 ? n : 1
}
