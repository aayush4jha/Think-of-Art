import Image from "next/image"
import Link from "next/link"
import { Suspense } from "react"
import { ShieldCheck } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { PageHeader, StatusBadge } from "@/components/admin/ui"
import { Empty, StatusTabs } from "@/components/admin/catalog/common"
import { ReviewActions } from "@/components/admin/catalog/review-actions"
import { listParams } from "@/components/admin/catalog/params"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { StarRating } from "@/components/common/star-rating"
import { formatDate } from "@/lib/format"
import type { RawSearchParams } from "@/lib/catalog-params"

export const metadata = { title: "Reviews" }

export default function ReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  return (
    <>
      <PageHeader title="Reviews" description="Approve customer reviews before they appear on artwork pages." />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><List searchParams={searchParams} /></Suspense>
    </>
  )
}

async function List({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams
  const { str, page, from, to, pageSize } = listParams(sp, 20)
  const status = (["pending", "approved", "rejected"] as const).find((s) => s === (str("status") ?? "pending")) ?? "pending"
  const supabase = await createClient()
  const [{ data, count }, ...counts] = await Promise.all([
    supabase.from("reviews").select("id, rating, title, body, image_urls, is_verified_purchase, status, moderation_note, created_at, user_id, artwork:artworks(id, slug, title, images:artwork_images(url, is_primary))", { count: "exact" }).eq("status", status).order("created_at", { ascending: false }).range(from, to),
    ...(["pending", "approved", "rejected"] as const).map((s) => supabase.from("reviews").select("id", { count: "exact", head: true }).eq("status", s)),
  ])
  const userIds = [...new Set((data ?? []).map((r) => r.user_id))]
  const { data: profiles } = userIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", userIds) : { data: [] }
  const who = new Map((profiles ?? []).map((p) => [p.id, p]))

  return (
    <>
      <StatusTabs tabs={[{ value: "", label: "Pending", count: counts[0]?.count ?? 0 }, { value: "approved", label: "Approved", count: counts[1]?.count ?? 0 }, { value: "rejected", label: "Rejected", count: counts[2]?.count ?? 0 }]} />
      {(data ?? []).length === 0 ? <div className="border border-hairline bg-white"><Empty>No {status} reviews.</Empty></div> : (
        <ul className="space-y-3">
          {(data ?? []).map((r) => {
            const img = r.artwork?.images.find((i) => i.is_primary)?.url ?? r.artwork?.images[0]?.url
            const p = who.get(r.user_id)
            return (
              <li key={r.id} className="grid gap-4 border border-hairline bg-white p-4 sm:grid-cols-[64px_1fr]">
                <span className="relative size-16 bg-wall">{img && <Image src={img} alt="" fill sizes="64px" className="object-contain" />}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StarRating value={r.rating} size={13} />
                    {r.title && <span className="font-medium">{r.title}</span>}
                    <StatusBadge status={r.status} />
                    {r.is_verified_purchase && <span className="inline-flex items-center gap-1 text-xs text-success"><ShieldCheck className="size-3.5" /> Verified purchase</span>}
                  </div>
                  <p className="mt-2 text-sm leading-6">{r.body}</p>
                  {r.image_urls.length > 0 && <div className="mt-2 flex gap-2">{r.image_urls.slice(0, 4).map((u) => <span key={u} className="relative size-14 bg-wall"><Image src={u} alt="" fill sizes="56px" className="object-cover" /></span>)}</div>}
                  <p className="mt-2 text-xs text-stone">
                    {p?.full_name ?? "Customer"} · {p?.email} · {formatDate(r.created_at)} · on{" "}
                    {r.artwork ? <Link href={`/admin/artworks/${r.artwork.id}`} className="underline underline-offset-4">{r.artwork.title}</Link> : "deleted artwork"}
                  </p>
                  {r.moderation_note && <p className="mt-1 text-xs text-stone">Note: {r.moderation_note}</p>}
                  <div className="mt-3"><ReviewActions id={r.id} status={r.status} /></div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <PaginationLinks page={page} pageCount={Math.ceil((count ?? 0) / pageSize)} sp={sp} basePath="/admin/reviews" />
    </>
  )
}
