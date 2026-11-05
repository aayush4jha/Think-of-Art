import { EDITION_LABELS } from "@/lib/constants"
import { cn } from "@/lib/utils"

export function EditionBadge({ edition, className }: { edition: "original" | "limited_edition" | "open_edition"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center px-2 text-[10.5px] font-medium tracking-[0.12em] uppercase",
        edition === "original" ? "bg-ink text-paper" : "border border-ink/25 bg-paper/90 text-ink",
        className
      )}
    >
      {EDITION_LABELS[edition]}
    </span>
  )
}

export function AvailabilityLabel({ stock, edition, className }: { stock: number; edition: string; className?: string }) {
  if (stock <= 0) return <span className={cn("text-xs font-medium tracking-wide text-vermilion uppercase", className)}>Sold</span>
  if (edition !== "original" && stock <= 3) return <span className={cn("text-xs text-warning", className)}>Only {stock} left</span>
  return null
}
