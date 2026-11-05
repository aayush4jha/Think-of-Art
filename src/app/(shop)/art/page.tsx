import type { Metadata } from "next"
import { Suspense } from "react"
import { CatalogSkeleton, CatalogView } from "@/components/catalog/catalog-view"
import { Breadcrumbs } from "@/components/common/breadcrumbs"
import { siteUrl } from "@/server/env"

export const metadata: Metadata = {
  title: "Buy Original Art & Paintings Online",
  description: "Browse original paintings, limited-edition prints, sculpture, photography and drawings. Filter by style, medium, subject, size and price.",
  alternates: { canonical: "/art" },
}

export default function AllArtPage({ searchParams }: PageProps<"/art">) {
  return (
    <div className="container-page pt-8 pb-10">
      <Breadcrumbs items={[{ name: "All artworks", href: "/art" }]} siteUrl={siteUrl} />
      <header className="mt-6 mb-8 max-w-3xl">
        <h1 className="display-lg">All artworks</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-stone">Original paintings, limited editions, sculpture and photography — every work reviewed by our curators and shipped insured.</p>
      </header>
      <Suspense fallback={<CatalogSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Results({ searchParams }: { searchParams: PageProps<"/art">["searchParams"] }) {
  return <CatalogView searchParams={await searchParams} fixed={{}} basePath="/art" showCategories />
}
