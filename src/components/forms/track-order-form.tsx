"use client"

import { useRouter } from "next/navigation"
import { useActionState, useEffect } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FormMessage } from "@/components/forms/field"
import { lookupOrder } from "@/server/actions/track"

export function TrackOrderForm() {
  const router = useRouter()
  const [state, action, pending] = useActionState(lookupOrder, null)
  useEffect(() => {
    if (state?.ok) router.push(state.data.url)
  }, [state, router])
  const fe = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form action={action} className="space-y-5" noValidate>
      <Field id="t-order" label="Order number" required error={fe?.orderNumber}><Input id="t-order" name="orderNumber" placeholder="TOA10042" autoCapitalize="characters" /></Field>
      <Field id="t-email" label="Email used at checkout" required error={fe?.email}><Input id="t-email" name="email" type="email" autoComplete="email" /></Field>
      {state && !state.ok && !fe && <FormMessage state={state} />}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Track order</Button>
    </form>
  )
}
