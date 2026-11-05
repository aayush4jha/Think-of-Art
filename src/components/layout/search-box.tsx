"use client"

import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useId, useMemo, useRef, useState } from "react"
import { Clock, Loader2, Search, TrendingUp, X } from "lucide-react"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type Suggestions = {
  artworks: { slug: string; title: string; image_url: string | null; effective_price_paise: number }[]
  categories: { slug: string; name: string }[]
  terms: { kind: string; slug: string; name: string }[]
}

const RECENT_KEY = "toa:recent-searches"
const termHref = (t: { kind: string; slug: string }) =>
  `/art?${t.kind === "style" ? "style" : t.kind === "medium" ? "medium" : t.kind === "color" ? "color" : "subject"}=${t.slug}`

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]").slice(0, 6)
  } catch {
    return []
  }
}

export function rememberSearch(q: string) {
  try {
    const next = [q, ...readRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // storage unavailable
  }
}

export function SearchBox({ popular, className, autoFocus, onNavigate }: { popular: string[]; className?: string; autoFocus?: boolean; onNavigate?: () => void }) {
  const router = useRouter()
  const listId = useId()
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<Suggestions | null>(null)
  const [recent, setRecent] = useState<string[]>([])
  const [active, setActive] = useState(-1)
  const wrapRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        if (res.ok) setData(await res.json())
      } catch {
        // aborted / offline
      } finally {
        setLoading(false)
      }
    }, 180)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [query])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
  }, [])

  // Flattened, keyboard-navigable options
  type Option = { key: string; href: string; label: string; group: string; art?: Suggestions["artworks"][number] }
  const options = useMemo((): Option[] => {
    const q = query.trim()
    if (q.length < 2 || !data) {
      return [
        ...recent.map((r) => ({ key: `r:${r}`, href: `/search?q=${encodeURIComponent(r)}`, label: r, group: "Recent" })),
        ...popular.filter((p) => !recent.includes(p)).slice(0, 6).map((p) => ({ key: `p:${p}`, href: `/search?q=${encodeURIComponent(p)}`, label: p, group: "Popular" })),
      ]
    }
    return [
      ...data.artworks.map((a) => ({ key: `a:${a.slug}`, href: `/artwork/${a.slug}`, label: a.title, group: "Artworks", art: a })),
      ...data.categories.map((c) => ({ key: `c:${c.slug}`, href: `/art/${c.slug}`, label: c.name, group: "Categories" })),
      ...data.terms.map((t) => ({ key: `t:${t.kind}:${t.slug}`, href: termHref(t), label: t.name, group: (t.kind === "style" ? "Styles" : t.kind === "medium" ? "Mediums" : t.kind === "color" ? "Colours" : "Subjects") as string })),
    ]
  }, [data, query, recent, popular])

  const go = (href: string, q?: string) => {
    if (q) rememberSearch(q)
    setOpen(false)
    setActive(-1)
    onNavigate?.()
    router.push(href)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (active >= 0 && options[active]) return go(options[active]!.href)
    const q = query.trim()
    if (q) go(`/search?q=${encodeURIComponent(q)}`, q)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(i + 1, options.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, -1))
    } else if (e.key === "Escape") {
      setOpen(false)
      inputRef.current?.blur()
    }
  }

  const q = query.trim()
  const groups = [...new Set(options.map((o) => o.group))]
  const noResults = q.length >= 2 && data && options.length === 0 && !loading

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <form role="search" onSubmit={submit} className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone" aria-hidden />
        <input
          ref={inputRef}
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(-1)
            setOpen(true)
          }}
          onFocus={() => {
            setRecent(readRecent())
            setOpen(true)
          }}
          onKeyDown={onKeyDown}
          placeholder="Search artworks, styles, subjects…"
          aria-label="Search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          className="h-11 w-full rounded-[2px] border border-hairline bg-white pr-10 pl-10 text-sm outline-none placeholder:text-stone/80 focus:border-ink [&::-webkit-search-cancel-button]:hidden"
        />
        {loading ? (
          <Loader2 className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-stone" aria-hidden />
        ) : query ? (
          <button type="button" onClick={() => setQuery("")} className="absolute top-1/2 right-3 -translate-y-1/2 p-1 text-stone hover:text-ink" aria-label="Clear search">
            <X className="size-4" />
          </button>
        ) : null}
      </form>

      {open && (options.length > 0 || noResults) && (
        <div id={listId} role="listbox" className="absolute top-full right-0 left-0 z-50 mt-1 max-h-[70vh] overflow-y-auto border border-hairline bg-white p-2 shadow-xl">
          {noResults && (
            <div className="px-3 py-6 text-center text-sm text-stone">
              No matches for “{q}”. Try a style like <button className="link-underline text-ink" onClick={() => go("/art?style=abstract")}>abstract</button> or browse{" "}
              <button className="link-underline text-ink" onClick={() => go("/art")}>all artworks</button>.
            </div>
          )}
          {groups.map((group) => (
            <div key={group} className="py-1">
              <div className="eyebrow flex items-center gap-1.5 px-3 pt-2 pb-1.5">
                {group === "Recent" && <Clock className="size-3" />}
                {group === "Popular" && <TrendingUp className="size-3" />}
                {group}
              </div>
              {options.map((o, i) =>
                o.group !== group ? null : (
                  <Link
                    key={o.key}
                    id={`${listId}-${i}`}
                    href={o.href}
                    role="option"
                    aria-selected={active === i}
                    onClick={(e) => {
                      e.preventDefault()
                      go(o.href, o.group === "Recent" || o.group === "Popular" ? o.label : q || undefined)
                    }}
                    onMouseEnter={() => setActive(i)}
                    className={cn("flex items-center gap-3 rounded-[2px] px-3 py-2 text-sm", active === i && "bg-muted")}
                  >
                    {o.art ? (
                      <>
                        <span className="relative size-11 shrink-0 overflow-hidden bg-wall">
                          {o.art.image_url && <Image src={o.art.image_url} alt="" fill sizes="44px" className="object-cover" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{o.art.title}</span>
                        </span>
                        <span className="text-xs text-stone">{formatPrice(o.art.effective_price_paise)}</span>
                      </>
                    ) : (
                      <span className="truncate">{o.label}</span>
                    )}
                  </Link>
                )
              )}
            </div>
          ))}
          {q.length >= 2 && options.length > 0 && (
            <button onClick={() => go(`/search?q=${encodeURIComponent(q)}`, q)} className="mt-1 w-full border-t border-hairline px-3 pt-3 pb-1.5 text-left text-sm font-medium hover:underline">
              See all results for “{q}”
            </button>
          )}
        </div>
      )}
    </div>
  )
}
