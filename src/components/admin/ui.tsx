import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function PageHeader({ title, description, actions, back }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {back && <Link href={back.href} className="mb-2 inline-block text-xs text-stone hover:text-ink">← {back.label}</Link>}
        <h1 className="font-display text-3xl leading-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-stone">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({ label, value, hint, icon: Icon, href, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon?: LucideIcon; href?: string; tone?: "default" | "warning" | "danger" }) {
  const body = (
    <div className={cn("h-full border bg-white p-4", tone === "warning" ? "border-warning/40" : tone === "danger" ? "border-destructive/40" : "border-hairline", href && "transition-colors hover:border-ink")}>
      <div className="flex items-center justify-between text-xs text-stone">{label}{Icon && <Icon className="size-4" strokeWidth={1.6} />}</div>
      <p className="mt-2 font-display text-3xl tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-stone">{hint}</p>}
    </div>
  )
  return href ? <Link href={href}>{body}</Link> : body
}

const TONES: Record<string, string> = {
  green: "bg-success/12 text-success",
  amber: "bg-warning/15 text-warning",
  red: "bg-destructive/10 text-destructive",
  blue: "bg-[#2c4f8c]/10 text-[#2c4f8c]",
  gray: "bg-muted text-stone",
  ink: "bg-ink text-paper",
}

const STATUS_TONE: Record<string, keyof typeof TONES> = {
  published: "green", active: "green", approved: "green", paid: "green", delivered: "green", processed: "green", captured: "green", sent: "green", subscribed: "green", resolved: "green", responded: "green",
  pending_review: "amber", pending: "amber", pending_payment: "amber", processing: "blue", packed: "blue", shipped: "blue", out_for_delivery: "blue", confirmed: "blue", new: "amber", open: "amber", assigned: "blue", in_progress: "blue", awaiting_customer: "gray", created: "gray",
  rejected: "red", cancelled: "red", failed: "red", payment_failed: "red", expired: "gray", returned: "red", refunded: "gray", partially_refunded: "amber", inactive: "gray", archived: "gray", unpublished: "gray", draft: "gray", skipped: "gray", unsubscribed: "gray", closed: "gray", unpaid: "gray",
}

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center px-2 text-[11px] font-medium whitespace-nowrap capitalize", TONES[STATUS_TONE[status] ?? "gray"], className)}>
      {label ?? status.replace(/_/g, " ")}
    </span>
  )
}

/** Simple semantic table wrapper with consistent admin styling. */
export function AdminTable({ head, children, empty }: { head: React.ReactNode; children: React.ReactNode; empty?: React.ReactNode }) {
  return (
    <div className="overflow-x-auto border border-hairline bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="border-b border-hairline bg-muted/50 text-left text-xs text-stone [&_th]:px-4 [&_th]:py-2.5 [&_th]:font-medium">{head}</thead>
        <tbody className="divide-y divide-hairline [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle">{children}</tbody>
      </table>
      {empty}
    </div>
  )
}
