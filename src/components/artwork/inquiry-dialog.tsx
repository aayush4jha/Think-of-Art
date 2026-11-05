"use client"

import { useActionState, useState } from "react"
import { Loader2, MessageCircle } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, FormMessage } from "@/components/forms/field"
import { useViewer } from "@/components/providers/viewer-provider"
import { submitInquiry } from "@/server/actions/engagement"
import { ARTWORK_INQUIRY_TOPICS } from "@/lib/constants"

export function InquiryDialog({ artworkId, title, type = "artwork", trigger }: { artworkId?: string; title: string; type?: "artwork" | "advisor"; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [state, action, pending] = useActionState(submitInquiry, null)
  const viewer = useViewer()
  const fe = state && !state.ok ? state.fieldErrors : undefined

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <button type="button" className="inline-flex items-center gap-2 text-sm text-ink/80 hover:text-ink">
            <MessageCircle className="size-4" /> {type === "artwork" ? "Ask about this artwork" : "Contact an art advisor"}
          </button>
        )}
      </DialogTrigger>
      <DialogContent className="rounded-[2px] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">{type === "artwork" ? "Ask about this artwork" : "Talk to an art advisor"}</DialogTitle>
          <DialogDescription>{type === "artwork" ? `About “${title}”. We usually reply within one working day.` : "Tell us what you're looking for and an advisor will be in touch."}</DialogDescription>
        </DialogHeader>
        {state?.ok ? (
          <div className="space-y-4">
            <FormMessage state={state} />
            <Button className="w-full" onClick={() => setOpen(false)}>Close</Button>
          </div>
        ) : (
          <form action={action} className="space-y-4" noValidate>
            <input type="hidden" name="type" value={type} />
            {artworkId && <input type="hidden" name="artworkId" value={artworkId} />}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="iq-name" label="Name" required error={fe?.name}>
                <Input id="iq-name" name="name" defaultValue={viewer.user?.name ?? ""} autoComplete="name" required aria-invalid={!!fe?.name} />
              </Field>
              <Field id="iq-email" label="Email" required error={fe?.email}>
                <Input id="iq-email" name="email" type="email" defaultValue={viewer.user?.email ?? ""} autoComplete="email" required aria-invalid={!!fe?.email} />
              </Field>
            </div>
            <Field id="iq-phone" label="Phone" hint="Optional — for a quicker call back" error={fe?.phone}>
              <Input id="iq-phone" name="phone" type="tel" autoComplete="tel" aria-invalid={!!fe?.phone} />
            </Field>
            {type === "artwork" && (
              <Field id="iq-topic" label="Topic">
                <select id="iq-topic" name="topic" className="h-11 w-full border border-input bg-white px-3 text-sm">
                  {ARTWORK_INQUIRY_TOPICS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
            )}
            <Field id="iq-message" label="Message" required error={fe?.message}>
              <Textarea id="iq-message" name="message" rows={4} required aria-invalid={!!fe?.message} placeholder={type === "artwork" ? "Could I see a photo of the back? Is framing available?" : "Room, wall size, budget, styles you love…"} />
            </Field>
            {state && !state.ok && !fe && <FormMessage state={state} />}
            <Button type="submit" className="w-full" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Send message</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
