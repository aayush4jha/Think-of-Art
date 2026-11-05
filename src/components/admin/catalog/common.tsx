"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useState, useTransition } from "react"
import { Loader2, Search } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import type { ActionResult } from "@/lib/action-result"
import { cn } from "@/lib/utils"

type AnyResult = ActionResult<unknown>

/** Runs a server action, toasts the outcome and refreshes server data. */
export function useActionRunner() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const run = (fn: () => Promise<AnyResult>, opts: { success?: string; onDone?: (r: AnyResult) => void } = {}) =>
    start(async () => {
      const res = await fn()
      if (!res.ok) toast.error(res.error)
      else toast.success(res.message ?? opts.success ?? "Saved")
      opts.onDone?.(res)
      if (res.ok) router.refresh()
    })
  return { pending, run }
}

export function ListToolbar({ searchPlaceholder = "Search…", filters = [], children }: {
  searchPlaceholder?: string
  filters?: { name: string; label: string; options: { value: string; label: string }[] }[]
  children?: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [q, setQ] = useState(params.get("q") ?? "")
  const [pending, start] = useTransition()
  const update = (mut: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params.toString())
    mut(next)
    next.delete("page")
    start(() => router.replace(`${pathname}${next.toString() ? `?${next}` : ""}`))
  }
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <form
        className="relative min-w-[220px] flex-1 sm:max-w-sm"
        onSubmit={(e) => {
          e.preventDefault()
          update((p) => (q.trim() ? p.set("q", q.trim()) : p.delete("q")))
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} aria-label="Search" className="h-10 w-full border border-hairline bg-white pr-3 pl-9 text-sm outline-none focus:border-ink" />
      </form>
      {filters.map((f) => (
        <select
          key={f.name}
          aria-label={f.label}
          value={params.get(f.name) ?? ""}
          onChange={(e) => update((p) => (e.target.value ? p.set(f.name, e.target.value) : p.delete(f.name)))}
          className="h-10 border border-hairline bg-white px-3 text-sm"
        >
          <option value="">{f.label}: all</option>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ))}
      {pending && <Loader2 className="size-4 animate-spin text-stone" />}
      <div className="ml-auto flex gap-2">{children}</div>
    </div>
  )
}

export function StatusTabs({ name = "status", tabs }: { name?: string; tabs: { value: string; label: string; count?: number }[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const current = params.get(name) ?? ""
  return (
    <div className="scrollbar-none mb-4 flex gap-1 overflow-x-auto border-b border-hairline" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={current === t.value}
          onClick={() => {
            const next = new URLSearchParams(params.toString())
            if (t.value) next.set(name, t.value)
            else next.delete(name)
            next.delete("page")
            router.replace(`${pathname}${next.toString() ? `?${next}` : ""}`)
          }}
          className={cn("-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm", current === t.value ? "border-ink font-medium" : "border-transparent text-stone hover:text-ink")}
        >
          {t.label}{t.count != null && <span className="ml-1.5 text-xs text-stone tabular-nums">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function ConfirmAction({ label, title, description, confirmLabel = "Confirm", destructive, action, success, variant = "outline", size = "sm", disabled, onDone }: {
  label: React.ReactNode
  title: string
  description?: React.ReactNode
  confirmLabel?: string
  destructive?: boolean
  action: () => Promise<AnyResult>
  success?: string
  variant?: "outline" | "default" | "ghost" | "destructive" | "secondary"
  size?: "sm" | "default" | "xs" | "icon-sm"
  disabled?: boolean
  onDone?: (r: AnyResult) => void
}) {
  const { pending, run } = useActionRunner()
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant={variant} size={size} disabled={disabled || pending}>{pending && <Loader2 className="animate-spin" />}{label}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-[2px]">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction className={destructive ? "bg-destructive text-white hover:bg-destructive/90" : undefined} onClick={() => run(action, { success, onDone })}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function ActionButton({ children, action, success, variant = "outline", size = "sm", className, disabled }: {
  children: React.ReactNode
  action: () => Promise<AnyResult>
  success?: string
  variant?: "outline" | "default" | "ghost" | "secondary"
  size?: "sm" | "default" | "xs" | "icon-sm"
  className?: string
  disabled?: boolean
}) {
  const { pending, run } = useActionRunner()
  return (
    <Button variant={variant} size={size} className={className} disabled={disabled || pending} onClick={() => run(action, { success })}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  )
}

/** Small error text helper for field error maps. */
export function FieldErr({ errors, name }: { errors: Record<string, string[]>; name: string }) {
  const m = errors[name]?.[0]
  return m ? <p className="mt-1 text-xs text-destructive" role="alert">{m}</p> : null
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-12 text-center text-sm text-stone">{children}</p>
}
