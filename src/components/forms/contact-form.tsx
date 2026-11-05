"use client"

import { useActionState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, FormMessage } from "@/components/forms/field"
import { submitInquiry } from "@/server/actions/engagement"

export function ContactForm() {
  const [state, action, pending] = useActionState(submitInquiry, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  if (state?.ok) return <FormMessage state={state} />
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="type" value="contact" />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="c-name" label="Name" required error={fe?.name}><Input id="c-name" name="name" autoComplete="name" /></Field>
        <Field id="c-email" label="Email" required error={fe?.email}><Input id="c-email" name="email" type="email" autoComplete="email" /></Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="c-phone" label="Phone" error={fe?.phone}><Input id="c-phone" name="phone" type="tel" autoComplete="tel" /></Field>
        <Field id="c-subject" label="Subject" error={fe?.subject}><Input id="c-subject" name="subject" /></Field>
      </div>
      <Field id="c-message" label="Message" required error={fe?.message}><Textarea id="c-message" name="message" rows={6} /></Field>
      {state && !state.ok && !fe && <FormMessage state={state} />}
      <Button type="submit" size="lg" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Send message</Button>
    </form>
  )
}
