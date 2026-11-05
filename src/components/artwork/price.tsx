import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

export function Price({ price, sale, className, size = "md" }: { price: number; sale?: number | null; className?: string; size?: "sm" | "md" | "lg" }) {
  const onSale = sale != null && sale < price
  const pct = onSale ? Math.round(((price - sale!) / price) * 100) : 0
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2 tabular-nums", size === "lg" && "text-2xl", size === "md" && "text-[15px]", size === "sm" && "text-sm", className)}>
      <span className={cn("font-medium", onSale && "text-vermilion")}>{formatPrice(onSale ? sale : price)}</span>
      {onSale && (
        <>
          <s className={cn("text-stone", size === "lg" ? "text-base" : "text-xs")}>{formatPrice(price)}</s>
          <span className={cn("text-vermilion", size === "lg" ? "text-sm" : "text-[11px]")}>{pct}% off</span>
        </>
      )}
    </span>
  )
}
