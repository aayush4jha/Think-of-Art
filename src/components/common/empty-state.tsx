import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function EmptyState({ icon: Icon, title, description, action, className }: {
  icon?: LucideIcon
  title: string
  description?: React.ReactNode
  action?: { label: string; href: string }
  className?: string
}) {
  return (
    <div className={cn("mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center", className)}>
      {Icon && (
        <div className="mb-5 grid size-14 place-items-center rounded-full border border-hairline bg-wall/60">
          <Icon className="size-6 text-stone" strokeWidth={1.5} />
        </div>
      )}
      <h2 className="font-display text-2xl">{title}</h2>
      {description && <div className="mt-2 text-sm leading-relaxed text-stone">{description}</div>}
      {action && (
        <Button asChild className="mt-6">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      )}
    </div>
  )
}
