import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { getCategoryBySlug } from "@/server/queries/catalog"
import { CatalogSkeleton, CatalogView } from "@/components/catalog/catalog-view"
import { Breadcrumbs } from "@/components/common/breadcrumbs"
import { siteUrl } from "@/server/env"

export async function generateMetadata({ params }: PageProps<"/art/[category]/[subcategory]">): Promise<Metadata> {
  const { category, subcategory } = await params
  const c = await getCategoryBySlug(category)
  const s = c?.subcategories.find((x) => x.slug === subcategory)
  if (!c || !s) return { title: "Not found" }
  return {
    title: `${s.name} — ${c.name}`,
    description: s.description ?? c.description ?? undefined,
    alternates: { canonical: `/art/${c.slug}/${s.slug}` },
  }
}

export default function SubcategoryPage(props: PageProps<"/art/[category]/[subcategory]">) {
  return (
    <div className="container-page pt-8 pb-10">
      <Suspense fallback={<CatalogSkeleton />}>
        <Content {...props} />
      </Suspense>
    </div>
  )
}

async function Content({ params, searchParams }: PageProps<"/art/[category]/[subcategory]">) {
  const { category, subcategory } = await params
  const c = await getCategoryBySlug(category)
  const s = c?.subcategories.find((x) => x.slug === subcategory)
  if (!c || !s) notFound()
  return (
    <>
      <Breadcrumbs items={[{ name: "Art", href: "/art" }, { name: c.name, href: `/art/${c.slug}` }, { name: s.name, href: `/art/${c.slug}/${s.slug}` }]} siteUrl={siteUrl} />
      <header className="mt-6 mb-8 max-w-3xl">
        <p className="eyebrow mb-2"><Link href={`/art/${c.slug}`} className="hover:text-ink">{c.name}</Link></p>
        <h1 className="display-lg">{s.name}</h1>
        {(s.description ?? c.description) && <p className="mt-3 text-[15px] leading-relaxed text-stone">{s.description ?? c.description}</p>}
      </header>
      <CatalogView searchParams={await searchParams} fixed={{ category: c.slug, subcategory: s.slug }} basePath={`/art/${c.slug}/${s.slug}`} />
    </>
  )
}
