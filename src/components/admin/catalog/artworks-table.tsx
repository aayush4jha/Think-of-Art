"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { Archive, Eye, EyeOff, Loader2, Star, StarOff, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AdminTable, StatusBadge } from "@/components/admin/ui"
import { bulkUpdateArtworks } from "@/server/actions/admin/catalog-artworks"
import { ARTWORK_STATUS_LABELS, EDITION_LABELS } from "@/lib/constants"
import { formatPrice } from "@/lib/format"
import { Empty, useActionRunner } from "./common"

export type ArtworkRow = {
  id: string
  slug: string
  title: string
  status: keyof typeof ARTWORK_STATUS_LABELS
  edition_type: keyof typeof EDITION_LABELS
  price_paise: number
  sale_price_paise: number | null
  stock_quantity: number
  is_low_stock: boolean | null
  is_featured: boolean
  category: string
  image: string | null
}

export function ArtworksTable({ rows }: { rows: ArtworkRow[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const { pending, run } = useActionRunner()
  const all = rows.length > 0 && selected.size === rows.length
  const toggle = (id: string) => setSelected((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })
  const bulk = (op: Parameters<typeof bulkUpdateArtworks>[1]) => run(() => bulkUpdateArtworks([...selected], op), { onDone: (r) => r.ok && setSelected(new Set()) })

  return (
    <>
      {selected.size > 0 && (
        <div className="sticky top-14 z-20 mb-3 flex flex-wrap items-center gap-2 border border-ink bg-paper px-3 py-2 text-sm">
          <span className="mr-2 font-medium">{selected.size} selected</span>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk("publish")}><Eye /> Publish</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk("unpublish")}><EyeOff /> Unpublish</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk("feature")}><Star /> Feature</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk("unfeature")}><StarOff /> Unfeature</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk("archive")}><Archive /> Archive</Button>
          {pending && <Loader2 className="size-4 animate-spin" />}
          <button className="ml-auto text-xs underline" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}
      <AdminTable
        head={
          <tr>
            <th className="w-10"><input type="checkbox" aria-label="Select all" checked={all} onChange={() => setSelected(all ? new Set() : new Set(rows.map((r) => r.id)))} /></th>
            <th>Artwork</th>
            <th>Category</th>
            <th>Edition</th>
            <th className="text-right">Price</th>
            <th className="text-right">Stock</th>
            <th>Status</th>
          </tr>
        }
        empty={rows.length === 0 ? <Empty>No artworks match these filters.</Empty> : undefined}
      >
        {rows.map((r) => (
          <tr key={r.id} className={selected.has(r.id) ? "bg-wall/50" : undefined}>
            <td><input type="checkbox" aria-label={`Select ${r.title}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} /></td>
            <td>
              <Link href={`/admin/artworks/${r.id}`} className="flex items-center gap-3">
                <span className="relative size-12 shrink-0 bg-wall">{r.image && <Image src={r.image} alt="" fill sizes="48px" className="object-contain p-0.5" />}</span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-medium hover:underline">{r.title}{r.is_featured && <Star className="size-3.5 fill-brass text-brass" aria-label="Featured" />}</span>
                </span>
              </Link>
            </td>
            <td className="text-stone">{r.category}</td>
            <td className="text-stone">{EDITION_LABELS[r.edition_type]}</td>
            <td className="text-right tabular-nums">
              {formatPrice(r.sale_price_paise ?? r.price_paise)}
              {r.sale_price_paise && <span className="block text-xs text-stone line-through">{formatPrice(r.price_paise)}</span>}
            </td>
            <td className={`text-right tabular-nums ${r.stock_quantity === 0 ? "text-vermilion" : r.is_low_stock ? "text-warning" : ""}`}>{r.stock_quantity}</td>
            <td><StatusBadge status={r.status} label={ARTWORK_STATUS_LABELS[r.status]} /></td>
          </tr>
        ))}
      </AdminTable>
    </>
  )
}

export function ImportLink() {
  return <Button asChild variant="outline" size="sm"><Link href="/admin/artworks/import"><Upload /> Import CSV</Link></Button>
}
