export default function AccountLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-64 animate-pulse bg-muted" />
      <div className="h-24 animate-pulse bg-muted" />
      <div className="h-64 animate-pulse bg-muted" />
    </div>
  )
}
