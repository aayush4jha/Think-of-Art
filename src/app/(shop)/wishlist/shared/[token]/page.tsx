import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createAdminClient } from "@/lib/supabase/admin"
import { loadWishlistItems } from "@/server/queries/wishlist"
import { formatPrice } from "@/lib/format"

export const metadata: Metadata = { title: "A shared wishlist", robots: { index: false } }

export default function SharedWishlistPage(props: PageProps<"/wishlist/shared/[token]">) {
  return (
    <div className="container-page pt-10 pb-16">
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Content {...props} /></Suspense>
    </div>
  )
}

async function Content({ params }: PageProps<"/wishlist/shared/[token]">) {
  const { token } = await params
  if (!/^[a-f0-9]{24}$/.test(token)) notFound()
  const db = createAdminClient()
  const { data: wl } = await db.from("wishlists").select("id, is_public, user_id").eq("share_token", token).maybeSingle()
  if (!wl?.is_public) notFound()
  const { data: owner } = await db.from("profiles").select("full_name").eq("id", wl.user_id).maybeSingle()
  const items = (await loadWishlistItems(db, wl.id)).filter((i) => i.available || i.stock === 0)
  const first = owner?.full_name?.split(" ")[0] ?? "A collector"
  return (
    <>
      <p className="eyebrow">Shared wishlist</p>
      <h1 className="display-lg mt-2">{first}&rsquo;s wishlist</h1>
      <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
        {items.map((i) => (
          <li key={i.artworkId}>
            <Link href={`/artwork/${i.slug}`} className="group block">
              <span className="art-frame relative block aspect-[4/5]">{i.imageUrl && <Image src={i.imageUrl} alt={i.title} fill sizes="(min-width: 1024px) 24vw, 48vw" className="object-contain p-[9%]" />}</span>
              <p className="mt-3 truncate text-sm font-medium group-hover:underline">{i.title}</p>
              <p className="mt-1 text-sm">{i.available ? formatPrice(i.pricePaise) : <span className="text-vermilion">Sold</span>}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
