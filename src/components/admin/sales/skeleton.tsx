export function AdminSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="mb-6 h-9 w-64 animate-pulse bg-muted" />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-24 animate-pulse bg-muted" />)}
      </div>
      <div className="space-y-2">
        {Array.from({ length: rows }, (_, i) => <div key={i} className="h-12 animate-pulse bg-muted/70" />)}
      </div>
    </div>
  )
}
