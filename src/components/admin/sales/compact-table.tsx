/** Table for narrow dashboard cards (no minimum width, wraps gracefully). */
export function CompactTable({ head, children, empty }: { head: React.ReactNode; children: React.ReactNode; empty?: React.ReactNode }) {
  return (
    <div className="border border-hairline bg-white">
      <table className="w-full text-sm">
        <thead className="border-b border-hairline bg-muted/50 text-left text-xs text-stone [&_th]:px-3 [&_th]:py-2 [&_th]:font-medium">{head}</thead>
        <tbody className="divide-y divide-hairline [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-top">{children}</tbody>
      </table>
      {empty}
    </div>
  )
}
