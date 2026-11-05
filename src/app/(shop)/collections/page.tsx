import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { getCollections } from "@/server/queries/catalog"

export const metadata: Metadata = { title: "Curated art collections", description: "Editorial collections of original paintings and prints, chosen by our curators for every room and budget.", alternates: { canonical: "/collections" } }

export default async function CollectionsPage() {
  const collections = await getCollections()
  return (
    <div className="container-page pt-12 pb-16">
      <p className="eyebrow">Curated</p>
      <h1 className="display-lg mt-3">Collections</h1>
      <p className="mt-3 max-w-2xl text-stone">Edited selections for the way you live — refreshed every season by our curatorial team.</p>
      <div className="mt-12 grid gap-x-6 gap-y-14 md:grid-cols-2 xl:grid-cols-3">
        {collections.map((c, i) => (
          <Link key={c.slug} href={`/collections/${c.slug}`} className="group block">
            <div className="relative aspect-[4/5] overflow-hidden bg-wall">
              {c.cover_image_url && <Image src={c.cover_image_url} alt="" fill priority={i < 3} sizes="(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 100vw" className="object-cover transition-transform duration-[1200ms] ease-[var(--ease-gallery)] group-hover:scale-[1.03]" />}
            </div>
            <h2 className="mt-4 font-display text-3xl leading-tight">{c.title}</h2>
            {c.subtitle && <p className="mt-1 text-sm text-stone">{c.subtitle}</p>}
          </Link>
        ))}
      </div>
    </div>
  )
}
