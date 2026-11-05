import Image from "next/image"
import Link from "next/link"
import { Star } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { requireUser } from "@/server/auth"
import { getSettings } from "@/server/settings"
import { ReviewForm } from "@/components/account/review-form"
import { StatusBadge } from "@/components/admin/ui"
import { StarRating } from "@/components/common/star-rating"
import { EmptyState } from "@/components/common/empty-state"
import { formatDate } from "@/lib/format"

export const metadata = { title: "Reviews" }

function withinDays(iso: string, days: number) {
  return Date.now() - new Date(iso).getTime() < days * 86_400_000
}

export default async function ReviewsPage({ searchParams }: PageProps<"/account/reviews">) {
  const viewer = await requireUser("/account/reviews")
  const sp = await searchParams
  const artworkId = typeof sp.artwork === "string" && /^[0-9a-f-]{36}$/.test(sp.artwork) ? sp.artwork : null
  const supabase = await createClient()
  const settings = await getSettings()
  const { data: mine } = await supabase.from("reviews").select("id, artwork_id, rating, title, body, image_urls, status, created_at, moderation_note, is_verified_purchase, artwork:artworks(title, slug)").eq("user_id", viewer.id).order("created_at", { ascending: false })

  // Delivered or paid purchases awaiting a review
  const { data: purchased } = await createAdminClient()
    .from("order_items")
    .select("artwork_id, title, image_url, orders!inner(user_id, payment_status)")
    .eq("orders.user_id", viewer.id)
    .in("orders.payment_status", ["paid", "partially_refunded"])
  const reviewedIds = new Set((mine ?? []).map((r) => r.artwork_id))
  const toReview = [...new Map((purchased ?? []).filter((p) => p.artwork_id && !reviewedIds.has(p.artwork_id)).map((p) => [p.artwork_id!, p])).values()]

  let target: { id: string; title: string; image: string | null } | null = null
  if (artworkId) {
    const { data: a } = await createAdminClient().from("artworks").select("id, title, artwork_images(url, is_primary)").eq("id", artworkId).maybeSingle()
    if (a) target = { id: a.id, title: a.title, image: a.artwork_images.find((i) => i.is_primary)?.url ?? a.artwork_images[0]?.url ?? null }
  }
  const existing = (mine ?? []).find((r) => r.artwork_id === artworkId)
  const editable = existing ? withinDays(existing.created_at, settings.reviews.edit_window_days) : true

  return (
    <div className="space-y-12">
      <h1 className="display-md">Reviews</h1>
      {target && (
        <section className="grid gap-6 border border-hairline bg-white p-6 sm:grid-cols-[120px_1fr]">
          <span className="art-frame relative aspect-square">{target.image && <Image src={target.image} alt="" fill sizes="120px" className="object-contain p-2" />}</span>
          <div>
            <p className="eyebrow">{existing ? "Edit your review" : "Write a review"}</p>
            <h2 className="mt-1 font-display text-2xl">{target.title}</h2>
            <div className="mt-5">
              {editable ? <ReviewForm artworkId={target.id} initial={existing} allowDelete={settings.reviews.allow_delete} /> : <p className="text-sm text-stone">Reviews can be edited for {settings.reviews.edit_window_days} days after posting.</p>}
            </div>
          </div>
        </section>
      )}
      {toReview.length > 0 && (
        <section>
          <h2 className="mb-4 font-display text-2xl">Waiting for your thoughts</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {toReview.map((p) => (
              <li key={p.artwork_id}><Link href={`/account/reviews?artwork=${p.artwork_id}`} className="flex items-center gap-3 border border-hairline bg-white p-3 hover:border-ink">
                <span className="relative size-12 bg-wall">{p.image_url && <Image src={p.image_url} alt="" fill sizes="48px" className="object-cover" />}</span>
                <span className="flex-1 text-sm">{p.title}</span><Star className="size-4 text-stone" />
              </Link></li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-4 font-display text-2xl">Your reviews</h2>
        {!mine?.length ? <EmptyState title="No reviews yet" description="Reviews help other collectors choose with confidence." /> : (
          <ul className="divide-y divide-hairline border-y border-hairline">
            {mine.map((r) => (
              <li key={r.id} className="py-5">
                <div className="flex flex-wrap items-center gap-3">
                  <StarRating value={r.rating} size={13} />
                  {r.artwork && <Link href={`/artwork/${r.artwork.slug}`} className="text-sm font-medium hover:underline">{r.artwork.title}</Link>}
                  <StatusBadge status={r.status} label={r.status === "pending" ? "Awaiting approval" : undefined} />
                  <Link href={`/account/reviews?artwork=${r.artwork_id}`} className="ml-auto text-xs link-underline">Edit</Link>
                </div>
                {r.title && <p className="mt-2 font-medium">{r.title}</p>}
                <p className="mt-1 text-sm text-ink/85">{r.body}</p>
                <p className="mt-2 text-xs text-stone">{formatDate(r.created_at)}{r.is_verified_purchase ? " · Verified purchase" : ""}{r.moderation_note ? ` · Note: ${r.moderation_note}` : ""}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
