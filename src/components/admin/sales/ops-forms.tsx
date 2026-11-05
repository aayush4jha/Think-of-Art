"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import { useActionState, useEffect, useState, useTransition } from "react"
import { Loader2, Search, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Field } from "@/components/forms/field"
import { Markdown } from "@/components/common/markdown"
import { formatPrice } from "@/lib/format"
import type { ActionResult } from "@/lib/action-result"
import { searchArtworksForPicker } from "@/server/actions/admin/advisory"
import { ActionForm } from "./action-form"

type FormAction = (prev: ActionResult<unknown> | null, fd: FormData) => Promise<ActionResult<unknown>>

export function AssignForm({ action, members, current }: { action: FormAction; members: { id: string; name: string }[]; current: string | null }) {
  return (
    <ActionForm action={action} submitLabel="Save assignment" submitVariant="outline" resetOnSuccess={false}>
      {() => (
        <Field id="as-to" label="Assigned to">
          <select id="as-to" name="assignedTo" defaultValue={current ?? ""} className="h-10 w-full border border-input bg-white px-3 text-sm">
            <option value="">Unassigned</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
      )}
    </ActionForm>
  )
}

type Pick = { id: string; title: string; price: number; image: string | null }

export function RespondForm({ action, initialMessage, initialPicks }: { action: FormAction; initialMessage: string; initialPicks: Pick[] }) {
  const [picks, setPicks] = useState<Pick[]>(initialPicks)
  const [q, setQ] = useState("")
  const [results, setResults] = useState<Pick[]>([])
  const [searching, start] = useTransition()
  useEffect(() => {
    const t = setTimeout(() => start(async () => {
      const r = await searchArtworksForPicker(q)
      if (r.ok) setResults(r.data)
    }), 250)
    return () => clearTimeout(t)
  }, [q])
  return (
    <ActionForm action={action} submitLabel="Send shortlist to customer" resetOnSuccess={false}>
      {({ errors }) => (
        <div className="space-y-4">
          <Field id="rs-msg" label="Personal message" required error={errors.message}>
            <Textarea id="rs-msg" name="message" rows={5} defaultValue={initialMessage} placeholder="Thank you for the photos of your living room…" />
          </Field>
          {picks.map((p) => <input key={p.id} type="hidden" name="artworkIds" value={p.id} />)}
          <div>
            <p className="mb-2 text-[13px] font-medium">Recommended artworks ({picks.length}/12)</p>
            {picks.length > 0 && (
              <ul className="mb-3 space-y-2">
                {picks.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 border border-hairline p-2 text-sm">
                    <span className="w-5 text-xs text-stone">{i + 1}</span>
                    <span className="relative size-10 shrink-0 bg-wall">{p.image && <Image src={p.image} alt="" fill sizes="40px" className="object-contain" />}</span>
                    <span className="min-w-0 flex-1 truncate">{p.title}</span>
                    <span className="text-xs tabular-nums">{formatPrice(p.price)}</span>
                    <button type="button" onClick={() => setPicks(picks.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.title}`} className="p-1 text-stone hover:text-destructive"><X className="size-4" /></button>
                  </li>
                ))}
              </ul>
            )}
            <div className="relative">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search available artworks by title" className="pl-9" aria-label="Search artworks" />
              {searching && <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-stone" />}
            </div>
            <ul className="mt-2 max-h-64 divide-y divide-hairline overflow-y-auto border border-hairline">
              {results.filter((r) => !picks.some((p) => p.id === r.id)).map((r) => (
                <li key={r.id}>
                  <button type="button" disabled={picks.length >= 12} onClick={() => setPicks([...picks, r])} className="flex w-full items-center gap-3 px-2 py-1.5 text-left text-sm hover:bg-muted/50 disabled:opacity-40">
                    <span className="relative size-9 shrink-0 bg-wall">{r.image && <Image src={r.image} alt="" fill sizes="36px" className="object-contain" />}</span>
                    <span className="min-w-0 flex-1 truncate">{r.title}</span>
                    <span className="text-xs tabular-nums">{formatPrice(r.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </ActionForm>
  )
}

export function InquiryReplyForm({ action }: { action: FormAction }) {
  return (
    <ActionForm action={action} submitLabel="Send reply">
      {({ errors }) => (
        <div className="space-y-3">
          <Field id="iq-reply" label="Reply" required error={errors.message}><Textarea id="iq-reply" name="message" rows={5} /></Field>
          <label className="flex items-center gap-2 text-sm"><Checkbox name="close" /> Close after replying</label>
        </div>
      )}
    </ActionForm>
  )
}

export function TicketReplyForm({ action }: { action: FormAction }) {
  return (
    <ActionForm action={action} submitLabel="Send reply">
      {({ errors }) => (
        <div className="space-y-3">
          <Field id="tk-body" label="Reply to customer" required error={errors.body}><Textarea id="tk-body" name="body" rows={5} /></Field>
          <Field id="tk-status" label="Then set status">
            <select id="tk-status" name="status" defaultValue="awaiting_customer" className="h-10 w-full border border-input bg-white px-3 text-sm">
              <option value="awaiting_customer">Awaiting customer</option>
              <option value="open">Keep open</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </Field>
        </div>
      )}
    </ActionForm>
  )
}

export function CampaignForm({ action, campaign }: {
  action: (prev: ActionResult<{ id: string }> | null, fd: FormData) => Promise<ActionResult<{ id: string }>>
  campaign?: { id: string; subject: string; preheader: string | null; body_markdown: string } | null
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(action, null)
  const [body, setBody] = useState(campaign?.body_markdown ?? "")
  const [subject, setSubject] = useState(campaign?.subject ?? "")
  useEffect(() => {
    if (!state) return
    if (state.ok) {
      toast.success(state.message)
      router.push(`/admin/newsletter/campaigns/${state.data.id}`)
      router.refresh()
    } else toast.error(state.error)
  }, [state, router])
  const e = state && !state.ok ? state.fieldErrors ?? {} : {}
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <form action={formAction} className="space-y-4 border border-hairline bg-white p-5" noValidate>
        <input type="hidden" name="id" value={campaign?.id ?? ""} />
        <Field id="cp-subject" label="Subject" required error={e.subject}><Input id="cp-subject" name="subject" value={subject} onChange={(ev) => setSubject(ev.target.value)} maxLength={150} /></Field>
        <Field id="cp-pre" label="Preheader" hint="Preview text shown in the inbox"><Input id="cp-pre" name="preheader" defaultValue={campaign?.preheader ?? ""} maxLength={150} /></Field>
        <Field id="cp-body" label="Body (Markdown)" required error={e.body} hint="Headings (#), **bold**, *italic*, [links](https://…) and - lists">
          <Textarea id="cp-body" name="body" rows={16} value={body} onChange={(ev) => setBody(ev.target.value)} className="font-mono text-xs" />
        </Field>
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save draft</Button>
      </form>
      <div className="border border-hairline bg-[#f1eee8] p-5">
        <p className="eyebrow mb-3">Preview</p>
        <div className="border border-hairline bg-paper p-6">
          <p className="font-display text-2xl">{subject || "Subject"}</p>
          <Markdown className="mt-4">{body || "_Start writing to see a preview._"}</Markdown>
          <p className="mt-6 text-xs text-stone">Unsubscribe link is added automatically.</p>
        </div>
      </div>
    </div>
  )
}
