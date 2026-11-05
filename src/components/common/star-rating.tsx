import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

export function StarRating({ value, size = 14, className, label }: { value: number; size?: number; className?: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} role="img" aria-label={label ?? `${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} style={{ width: size, height: size }} className={cn(i <= Math.round(value) ? "fill-ink text-ink" : "text-hairline")} strokeWidth={1.5} />
      ))}
    </span>
  )
}
