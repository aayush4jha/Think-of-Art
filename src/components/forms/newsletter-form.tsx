"use client"

import { useActionState } from "react"
import { ArrowRight, Check, Loader2 } from "lucide-react"
import { subscribeNewsletter } from "@/server/actions/engagement"
import { cn } from "@/lib/utils"

export function NewsletterForm({ source = "footer", tone = "light", className }: { source?: string; tone?: "light" | "dark"; className?: string }) {
  const [state, action, pending] = useActionState(subscribeNewsletter, null)
  const dark = tone === "dark"
  if (state?.ok) {
    return (
      <p className={cn("flex items-center gap-2 text-sm", dark ? "text-paper" : "text-ink", className)} role="status">
        <Check className="size-4" /> {state.message}
      </p>
    )
  }
  return (
    <form action={action} className={cn("w-full", className)} noValidate>
      <input type="hidden" name="source" value={source} />
      <div className={cn("flex border-b", dark ? "border-paper/40 focus-within:border-paper" : "border-ink/40 focus-within:border-ink")}>
        <label htmlFor={`nl-${source}`} className="sr-only">Email address</label>
        <input
          id={`nl-${source}`}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="Your email address"
          aria-invalid={state && !state.ok ? true : undefined}
          aria-describedby={state && !state.ok ? `nl-${source}-error` : undefined}
          className={cn("h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none", dark ? "text-paper placeholder:text-paper/50" : "placeholder:text-stone")}
        />
        <button type="submit" disabled={pending} className={cn("grid w-12 place-items-center", dark ? "text-paper" : "text-ink")} aria-label="Subscribe">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
        </button>
      </div>
      {state && !state.ok && (
        <p id={`nl-${source}-error`} className="mt-2 text-xs text-vermilion" role="alert">{state.error}</p>
      )}
    </form>
  )
}
