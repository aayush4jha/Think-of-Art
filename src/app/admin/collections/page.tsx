import Image from "next/image"
import Link from "next/link"
import { Suspense } from "react"
import { ArrowDown, ArrowUp, Plus, Star } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { ActionButton, Empty } from "@/components/admin/catalog/common"
import { moveCollection } from "@/server/actions/admin/catalog-collections"

export const metadata = { title: "Collections" }

export default function CollectionsPage() {
  return (
    <>
      <PageHeader title="Collections" description="Curated, editorial groupings of artworks." actions={<Button asChild size="sm"><Link href="/admin/collections/new"><Plus /> New collection</Link></Button>} />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><List /></Suspense>
    </>
  )
}

async function List() {
  const supabase = await createClient()
  const { data } = await supabase.from("collections").select("id, slug, title, subtitle, cover_image_url, is_featured, is_active, rules, collection_artworks(count)").order("sort_order").order("title")
  const rows = data ?? []
  return (
    <AdminTable head={<tr><th>Collection</th><th className="text-right">Hand-picked</th><th>Rules</th><th>Status</th><th className="text-right">Order</th></tr>} empty={rows.length === 0 ? <Empty>No collections yet.</Empty> : undefined}>
      {rows.map((c, i) => {
        const rules = (c.rules ?? {}) as Record<string, unknown>
        return (
          <tr key={c.id}>
            <td>
              <Link href={`/admin/collections/${c.id}`} className="flex items-center gap-3">
                <span className="relative size-12 shrink-0 bg-wall">{c.cover_image_url && <Image src={c.cover_image_url} alt="" fill sizes="48px" className="object-cover" />}</span>
                <span><span className="flex items-center gap-1.5 font-medium hover:underline">{c.title}{c.is_featured && <Star className="size-3.5 fill-brass text-brass" aria-label="Featured" />}</span><span className="block text-xs text-stone">/collections/{c.slug}</span></span>
              </Link>
            </td>
            <td className="text-right tabular-nums">{(c.collection_artworks as unknown as { count: number }[])[0]?.count ?? 0}</td>
            <td className="text-xs text-stone">{Object.keys(rules).length ? Object.entries(rules).map(([k, v]) => `${k.replace(/_paise$/, "").replace(/_/g, " ")}: ${k.endsWith("_paise") ? `₹${Number(v) / 100}` : v}`).join(" · ") : "—"}</td>
            <td><StatusBadge status={c.is_active ? "active" : "inactive"} /></td>
            <td>
              <div className="flex justify-end gap-1">
                <ActionButton variant="ghost" size="icon-sm" disabled={i === 0} action={moveCollection.bind(null, c.id, "up")}><ArrowUp /></ActionButton>
                <ActionButton variant="ghost" size="icon-sm" disabled={i === rows.length - 1} action={moveCollection.bind(null, c.id, "down")}><ArrowDown /></ActionButton>
              </div>
            </td>
          </tr>
        )
      })}
    </AdminTable>
  )
}
