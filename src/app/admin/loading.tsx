export default function AdminLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-9 w-72 animate-pulse bg-muted" />
      <div className="grid gap-4 sm:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-24 animate-pulse bg-muted" />)}</div>
      <div className="h-80 animate-pulse bg-muted" />
    </div>
  )
}
