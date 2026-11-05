import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { cn } from "@/lib/utils"

export function SectionHeading({ eyebrow, title, subtitle, href, linkLabel = "View all", className, align = "left" }: {
  eyebrow?: string | null
  title: string
  subtitle?: string | null
  href?: string
  linkLabel?: string
  className?: string
  align?: "left" | "center"
}) {
  return (
    <div className={cn("mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between", align === "center" && "items-center text-center sm:flex-col sm:items-center", className)}>
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2 className="display-md">{title}</h2>
        {subtitle && <p className="mt-3 text-[15px] leading-relaxed text-stone">{subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="group inline-flex shrink-0 items-center gap-2 text-[13px] font-medium tracking-[0.02em]">
          <span className="link-underline">{linkLabel}</span>
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  )
}
