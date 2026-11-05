"use client"

import { useRouter } from "next/navigation"
import { useActionState, useEffect, useRef } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import type { ActionResult } from "@/lib/action-result"

type FormAction = (prev: ActionResult<unknown> | null, formData: FormData) => Promise<ActionResult<unknown>>

/**
 * Form bound to a server action with toast feedback and a router refresh on
 * success. Field errors are exposed to children through `errors`.
 */
export function ActionForm({ action, children, submitLabel, className, resetOnSuccess = true, submitVariant = "default" }: {
  action: FormAction
  children: (state: { errors: Record<string, string[]>; pending: boolean }) => React.ReactNode
  submitLabel: string
  className?: string
  resetOnSuccess?: boolean
  submitVariant?: "default" | "outline" | "accent" | "destructive"
}) {
  const router = useRouter()
  const ref = useRef<HTMLFormElement>(null)
  const [state, formAction, pending] = useActionState(action, null)
  useEffect(() => {
    if (!state) return
    if (state.ok) {
      toast.success(state.message ?? "Saved")
      if (resetOnSuccess) ref.current?.reset()
      router.refresh()
    } else toast.error(state.error)
  }, [state, router, resetOnSuccess])
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {}
  return (
    <form ref={ref} action={formAction} className={className} noValidate>
      {children({ errors, pending })}
      <Button type="submit" size="sm" variant={submitVariant} disabled={pending} className="mt-3">
        {pending && <Loader2 className="animate-spin" />} {submitLabel}
      </Button>
    </form>
  )
}
