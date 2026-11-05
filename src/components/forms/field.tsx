import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

/** Label + control + error/help text with the right ARIA wiring. */
export function Field({ id, label, error, hint, required, className, children }: {
  id: string
  label: React.ReactNode
  error?: string[] | string
  hint?: React.ReactNode
  required?: boolean
  className?: string
  children: React.ReactNode
}) {
  const msg = Array.isArray(error) ? error[0] : error
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-[13px] font-medium text-ink/90">
        {label}
        {required && <span className="text-vermilion" aria-hidden> *</span>}
      </Label>
      {children}
      {msg ? (
        <p id={`${id}-error`} className="text-xs text-destructive" role="alert">{msg}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-stone">{hint}</p>
      ) : null}
    </div>
  )
}

export function FormMessage({ state }: { state: { ok: boolean; error?: string; message?: string } | null }) {
  if (!state) return null
  if (state.ok) return state.message ? <p className="border border-success/30 bg-success/5 px-4 py-3 text-sm text-success" role="status">{state.message}</p> : null
  return <p className="border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">{state.error}</p>
}
