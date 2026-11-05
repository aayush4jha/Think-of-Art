import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { createAdminClient } from "@/lib/supabase/admin"
import { createPublicClient } from "@/lib/supabase/server"
import { getPopularSearches, getArtworkRail } from "@/server/queries/catalog"
import { CatalogSkeleton, CatalogView } from "@/components/catalog/catalog-view"
import { ArtworkRail } from "@/components/home/rail"

export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } }

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="container-page pt-10 pb-10">
      <Suspense fallback={<CatalogSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Content({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const sp = await searchParams
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 100)
  const [{ data: suggestions }, popular] = await Promise.all([
    q.length >= 2 ? createPublicClient().rpc("search_suggestions", { p_query: q, p_limit: 6 }) : Promise.resolve({ data: null }),
    getPopularSearches(10),
  ])
  const s = (suggestions ?? { categories: [] }) as { categories: { slug: string; name: string }[] }

  // Count results for analytics/popular searches without blocking the page on errors
  if (q.length >= 2) {
    const { data: count } = await createPublicClient().rpc("search_artworks", { p_query: q, p_limit: 1 })
    await createAdminClient().rpc("record_search", { p_query: q, p_result_count: Number(count?.[0]?.total_count ?? 0) })
  }

  const empty = (
    <div className="space-y-6">
      <p>Nothing matched “{q}”. Check the spelling, try a broader word, or explore:</p>
      <div className="flex flex-wrap gap-2">
        {popular.map((p) => <Link key={p} href={`/search?q=${encodeURIComponent(p)}`} className="border border-hairline bg-white px-3 py-1.5 text-sm hover:border-ink">{p}</Link>)}
        {["abstract", "landscape", "folk", "minimalist"].map((t) => <Link key={t} href={`/search?q=${t}`} className="border border-hairline bg-white px-3 py-1.5 text-sm hover:border-ink">{t}</Link>)}
      </div>
    </div>
  )

  return (
    <>
      <header className="mb-8">
        <p className="eyebrow">Search</p>
        <h1 className="display-lg mt-2">{q ? <>Results for “{q}”</> : "Search the collection"}</h1>
      </header>
      {s.categories.length > 0 && (
        <section className="mb-10">
          <h2 className="eyebrow mb-3">Categories</h2>
          <ul className="flex flex-wrap gap-3">
            {s.categories.map((c) => <li key={c.slug}><Link href={`/art/${c.slug}`} className="flex h-full items-center border border-hairline bg-white px-4 py-2 text-sm hover:border-ink">{c.name}</Link></li>)}
          </ul>
        </section>
      )}
      <CatalogView searchParams={sp} fixed={{ q: q || undefined }} basePath="/search" showCategories emptyHint={q ? empty : undefined} />
      {q && <NoResultsRail />}
    </>
  )
}

async function NoResultsRail() {
  const items = await getArtworkRail("popular", 4)
  return <div className="-mx-4 sm:-mx-6 lg:-mx-10"><ArtworkRail title="Collectors are loving" items={items} href="/art?sort=popular" /></div>
}
