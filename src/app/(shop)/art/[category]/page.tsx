import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { getCategoryBySlug } from "@/server/queries/catalog"
import { CatalogSkeleton, CatalogView } from "@/components/catalog/catalog-view"
import { Breadcrumbs } from "@/components/common/breadcrumbs"
import { siteUrl } from "@/server/env"

export async function generateMetadata({ params }: PageProps<"/art/[category]">): Promise<Metadata> {
  const { category } = await params
  const c = await getCategoryBySlug(category)
  if (!c) return { title: "Category not found" }
  return {
    title: c.seo_title ?? `${c.name} — Buy ${c.name} Online`,
    description: c.seo_description ?? c.description ?? undefined,
    alternates: { canonical: `/art/${c.slug}` },
    openGraph: { title: c.name, description: c.description ?? undefined, ...(c.image_url ? { images: [c.image_url] } : {}) },
  }
}

export default function CategoryPage(props: PageProps<"/art/[category]">) {
  return (
    <div className="container-page pt-8 pb-10">
      <Suspense fallback={<CategoryFallback />}>
        <CategoryContent {...props} />
      </Suspense>
    </div>
  )
}

function CategoryFallback() {
  return (
    <>
      <div className="h-4 w-48 animate-pulse bg-muted" />
      <div className="mt-6 mb-8 h-12 w-80 animate-pulse bg-muted" />
      <CatalogSkeleton />
    </>
  )
}

async function CategoryContent({ params, searchParams }: PageProps<"/art/[category]">) {
  const { category } = await params
  const c = await getCategoryBySlug(category)
  if (!c) notFound()
  const sp = await searchParams
  return (
    <>
      <Breadcrumbs items={[{ name: "Art", href: "/art" }, { name: c.name, href: `/art/${c.slug}` }]} siteUrl={siteUrl} />
      <header className="mt-6 mb-8 max-w-3xl">
        <h1 className="display-lg">{c.name}</h1>
        {c.description && <p className="mt-3 text-[15px] leading-relaxed text-stone">{c.description}</p>}
      </header>
      {c.subcategories.length > 0 && (
        <nav aria-label={`${c.name} types`} className="scrollbar-none -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {c.subcategories.map((s) => (
            <Link key={s.slug} href={`/art/${c.slug}/${s.slug}`} className="inline-flex h-9 shrink-0 items-center border border-hairline bg-white px-4 text-sm hover:border-ink">{s.name}</Link>
          ))}
        </nav>
      )}
      <CatalogView searchParams={sp} fixed={{ category: c.slug }} basePath={`/art/${c.slug}`} />
    </>
  )
}
