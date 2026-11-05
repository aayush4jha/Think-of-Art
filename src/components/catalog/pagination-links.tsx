import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { withParam, type RawSearchParams } from "@/lib/catalog-params"
import { cn } from "@/lib/utils"

export function PaginationLinks({ page, pageCount, sp, basePath }: { page: number; pageCount: number; sp: RawSearchParams; basePath: string }) {
  if (pageCount <= 1) return null
  const href = (p: number) => `${basePath}${withParam(sp, "page", p === 1 ? null : String(p))}`
  const pages = new Set([1, pageCount, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pageCount))
  const sorted = [...pages].sort((a, b) => a - b)
  return (
    <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-1">
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev" className="grid size-10 place-items-center border border-hairline hover:border-ink" aria-label="Previous page"><ChevronLeft className="size-4" /></Link>
      )}
      {sorted.map((p, i) => (
        <span key={p} className="flex items-center">
          {i > 0 && p - sorted[i - 1]! > 1 && <span className="px-2 text-stone">…</span>}
          <Link href={href(p)} aria-current={p === page ? "page" : undefined} className={cn("grid size-10 place-items-center text-sm tabular-nums", p === page ? "bg-ink text-paper" : "border border-transparent hover:border-hairline")}>
            {p}
          </Link>
        </span>
      ))}
      {page < pageCount && (
        <Link href={href(page + 1)} rel="next" className="grid size-10 place-items-center border border-hairline hover:border-ink" aria-label="Next page"><ChevronRight className="size-4" /></Link>
      )}
    </nav>
  )
}
