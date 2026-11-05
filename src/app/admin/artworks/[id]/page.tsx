import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ExternalLink } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { PageHeader, StatusBadge } from "@/components/admin/ui"
import { Button } from "@/components/ui/button"
import { AdminArtworkEditor } from "@/components/admin/catalog/artwork-editor-client"
import { RemoveArtworkButton } from "@/components/admin/catalog/moderation-panel"
import { getArtworkForEditor, getArtworkFormOptions } from "@/server/queries/editor"
import { requireStaffPage } from "@/server/auth"
import { isUuid } from "@/components/admin/catalog/params"
import { ARTWORK_STATUS_LABELS } from "@/lib/constants"
import { formatNumber, formatPrice } from "@/lib/format"

export const metadata = { title: "Edit artwork" }

export default function EditArtworkPage({ params }: PageProps<"/admin/artworks/[id]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}>
        <Editor params={params} />
      </Suspense>
    </div>
  )
}

async function Editor({ params }: { params: PageProps<"/admin/artworks/[id]">["params"] }) {
  await requireStaffPage()
  const { id } = await params
  if (!isUuid(id)) notFound()
  const [initial, options] = await Promise.all([getArtworkForEditor(id), getArtworkFormOptions()])
  if (!initial) notFound()
  const a = initial.artwork
  const supabase = await createClient()
  const { data: sold } = await supabase.from("order_items").select("quantity, line_subtotal_paise, discount_paise, order:orders!inner(payment_status)").eq("artwork_id", id)
  const paid = (sold ?? []).filter((s) => ["paid", "partially_refunded"].includes(s.order?.payment_status ?? ""))
  const units = paid.reduce((s, i) => s + i.quantity, 0)
  const revenue = paid.reduce((s, i) => s + i.line_subtotal_paise - i.discount_paise, 0)

  return (
    <>
      <PageHeader
        title={a.title}
        back={{ href: "/admin/artworks", label: "Artworks" }}
        description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={a.status} label={ARTWORK_STATUS_LABELS[a.status]} /></span>}
        actions={
          <>
            {a.status === "published" && <Button asChild variant="outline" size="sm"><Link href={`/artwork/${a.slug}`} target="_blank">View live <ExternalLink /></Link></Button>}
            <RemoveArtworkButton id={a.id} hasOrders={(sold ?? []).length > 0} />
          </>
        }
      />
      <dl className="mb-6 grid grid-cols-2 gap-px border border-hairline bg-hairline text-sm sm:grid-cols-4">
        {[["Views", formatNumber(a.view_count)], ["Wishlisted", formatNumber(a.wishlist_count)], ["Units sold", formatNumber(units)], ["Revenue", formatPrice(revenue)]].map(([k, v]) => (
          <div key={k} className="bg-white px-4 py-3"><dt className="text-xs text-stone">{k}</dt><dd className="mt-0.5 font-display text-2xl">{v}</dd></div>
        ))}
      </dl>
      <AdminArtworkEditor options={options} initial={initial} />
    </>
  )
}
