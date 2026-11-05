import type { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { getCollectionBySlug } from "@/server/queries/catalog"
import { CatalogSkeleton, CatalogView } from "@/components/catalog/catalog-view"
import { Breadcrumbs } from "@/components/common/breadcrumbs"
import { siteUrl } from "@/server/env"

export async function generateMetadata({ params }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const { slug } = await params
  const c = await getCollectionBySlug(slug)
  if (!c) return { title: "Collection not found" }
  return { title: c.seo_title ?? c.title, description: c.seo_description ?? c.subtitle ?? c.description ?? undefined, alternates: { canonical: `/collections/${c.slug}` }, openGraph: { images: c.cover_image_url ? [c.cover_image_url] : [] } }
}

export default function CollectionPage(props: PageProps<"/collections/[slug]">) {
  return (
    <Suspense fallback={<div className="container-page pt-10"><CatalogSkeleton /></div>}>
      <Content {...props} />
    </Suspense>
  )
}

async function Content({ params, searchParams }: PageProps<"/collections/[slug]">) {
  const { slug } = await params
  const c = await getCollectionBySlug(slug)
  if (!c) notFound()
  return (
    <>
      <section className="relative isolate overflow-hidden bg-wall">
        {c.cover_image_url && <Image src={c.cover_image_url} alt="" fill priority sizes="100vw" className="object-cover opacity-90" />}
        <div className="absolute inset-0 bg-gradient-to-r from-paper/95 via-paper/70 to-paper/10" />
        <div className="container-page relative py-20 sm:py-28">
          <Breadcrumbs siteUrl={siteUrl} items={[{ name: "Collections", href: "/collections" }, { name: c.title, href: `/collections/${c.slug}` }]} />
          <p className="eyebrow mt-8">Collection</p>
          <h1 className="display-xl mt-3 max-w-3xl">{c.title}</h1>
          {(c.description ?? c.subtitle) && <p className="mt-5 max-w-xl text-lg text-ink/75">{c.description ?? c.subtitle}</p>}
        </div>
      </section>
      <div className="container-page pt-10 pb-10">
        <CatalogView searchParams={await searchParams} fixed={{ collection: c.slug }} basePath={`/collections/${c.slug}`} showCategories />
      </div>
    </>
  )
}
