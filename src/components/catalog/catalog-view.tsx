import { Frown } from "lucide-react"
import type { ArtworkFilters } from "@/server/queries/catalog"
import { getNavigation, searchArtworks } from "@/server/queries/catalog"
import { countActiveFilters, parseCatalogParams, type RawSearchParams } from "@/lib/catalog-params"
import { ArtworkGrid } from "@/components/artwork/artwork-card"
import { EmptyState } from "@/components/common/empty-state"
import { ActiveFilters, CatalogProvider, CatalogToolbar, FilterPanel, ResultsShell, type FacetOptions } from "./catalog-controls"
import { PaginationLinks } from "./pagination-links"

/**
 * Shared listing body for /art, categories, subcategories, collections and
 * search. `fixed` filters come from the route and cannot be removed by the user.
 */
export async function CatalogView({ searchParams, fixed, basePath, showCategories, hide = [], emptyHint }: {
  searchParams: RawSearchParams
  fixed: Partial<ArtworkFilters>
  basePath: string
  showCategories?: boolean
  hide?: string[]
  emptyHint?: React.ReactNode
}) {
  const { filters, view } = parseCatalogParams(searchParams)
  const merged: ArtworkFilters = { ...filters, ...Object.fromEntries(Object.entries(fixed).filter(([, v]) => v !== undefined)) }
  const [result, nav] = await Promise.all([searchArtworks(merged), getNavigation()])
  const facets: FacetOptions = {
    categories: showCategories ? nav.navCategories.map((c) => ({ slug: c.slug, name: c.name })) : undefined,
    styles: nav.styles,
    mediums: nav.mediums,
    subjects: nav.subjects,
    colors: nav.colors,
  }
  const active = countActiveFilters(filters)

  return (
    <CatalogProvider>
      <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-[140px] max-h-[calc(100vh-160px)] overflow-y-auto pr-2">
            <FilterPanel facets={facets} hide={hide} />
          </div>
        </aside>
        <div className="min-w-0">
          <CatalogToolbar total={result.total} facets={facets} activeCount={active} hide={hide} />
          <ActiveFilters facets={facets} />
          <div className="mt-8">
            <ResultsShell>
              {result.items.length === 0 ? (
                <EmptyState
                  icon={Frown}
                  title="No artworks match"
                  description={emptyHint ?? "Try removing a filter or widening your price range."}
                  action={{ label: "Browse all artworks", href: "/art" }}
                />
              ) : (
                <ArtworkGrid items={result.items} view={view} columns={3} />
              )}
              <PaginationLinks page={result.page} pageCount={result.pageCount} sp={searchParams} basePath={basePath} />
            </ResultsShell>
          </div>
        </div>
      </div>
    </CatalogProvider>
  )
}

export function CatalogSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
      <div className="hidden space-y-4 lg:block">
        {Array.from({ length: 7 }, (_, i) => <div key={i} className="h-10 animate-pulse bg-muted" />)}
      </div>
      <div>
        <div className="h-14 animate-pulse border-y border-hairline bg-muted/40" />
        <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3">
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i}>
              <div className="aspect-[4/5] animate-pulse bg-muted" />
              <div className="mt-3 h-4 w-3/4 animate-pulse bg-muted" />
              <div className="mt-2 h-3 w-1/2 animate-pulse bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
