"use client"

import Image from "next/image"
import { useEffect, useState } from "react"
import { ArrowDown, ArrowUp, Loader2, Plus, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { searchArtworksForPicker, type PickerArtwork } from "@/server/actions/admin/catalog-collections"

/** Search published artworks and build an ordered selection. */
export function ArtworkPicker({ value, onChange, max = 300 }: { value: PickerArtwork[]; onChange: (v: PickerArtwork[]) => void; max?: number }) {
  const [q, setQ] = useState("")
  const [results, setResults] = useState<PickerArtwork[]>([])
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    let alive = true
    const t = setTimeout(async () => {
      setLoading(true)
      const res = await searchArtworksForPicker(q)
      if (alive && res.ok) setResults(res.data)
      if (alive) setLoading(false)
    }, 250)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q])
  const chosen = new Set(value.map((v) => v.id))
  const move = (i: number, d: number) => {
    const n = [...value]
    const [x] = n.splice(i, 1)
    n.splice(i + d, 0, x!)
    onChange(n)
  }
  const thumb = (src: string | null) => <span className="relative size-10 shrink-0 bg-wall">{src && <Image src={src} alt="" fill sizes="40px" className="object-contain" />}</span>
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="border border-hairline bg-white">
        <div className="relative border-b border-hairline">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search published artworks" aria-label="Search artworks" className="h-10 w-full pr-3 pl-9 text-sm outline-none" />
          {loading && <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-stone" />}
        </div>
        <ul className="max-h-80 divide-y divide-hairline overflow-y-auto">
          {results.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              {thumb(a.image)}
              <span className="min-w-0 flex-1"><span className="block truncate">{a.title}</span></span>
              <Button type="button" size="icon-sm" variant="outline" disabled={chosen.has(a.id) || value.length >= max} aria-label={`Add ${a.title}`} onClick={() => onChange([...value, a])}><Plus /></Button>
            </li>
          ))}
          {!loading && results.length === 0 && <li className="px-3 py-6 text-center text-sm text-stone">No matches</li>}
        </ul>
      </div>
      <div className="border border-hairline bg-white">
        <p className="border-b border-hairline px-3 py-2.5 text-sm font-medium">Selected ({value.length})</p>
        <ul className="max-h-80 divide-y divide-hairline overflow-y-auto">
          {value.map((a, i) => (
            <li key={a.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <span className="w-5 text-xs text-stone tabular-nums">{i + 1}</span>
              {thumb(a.image)}
              <span className="min-w-0 flex-1 truncate">{a.title}</span>
              <Button type="button" variant="ghost" size="icon-sm" disabled={i === 0} aria-label="Move up" onClick={() => move(i, -1)}><ArrowUp /></Button>
              <Button type="button" variant="ghost" size="icon-sm" disabled={i === value.length - 1} aria-label="Move down" onClick={() => move(i, 1)}><ArrowDown /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${a.title}`} onClick={() => onChange(value.filter((x) => x.id !== a.id))}><X /></Button>
            </li>
          ))}
          {value.length === 0 && <li className="px-3 py-6 text-center text-sm text-stone">Nothing hand-picked yet</li>}
        </ul>
      </div>
    </div>
  )
}
