"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { Loader2, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field } from "@/components/forms/field"
import { openTicket, replyToTicket } from "@/server/actions/account"

const CATEGORIES = [["order", "An order"], ["shipping", "Shipping & delivery"], ["returns", "Returns & refunds"], ["payment", "Payments"], ["artwork", "An artwork"], ["account", "My account"], ["general", "Something else"]] as const

export function NewTicketForm({ orders, defaultOrder }: { orders: { id: string; order_number: string }[]; defaultOrder?: string }) {
  const router = useRouter()
  const [v, setV] = useState({ subject: "", category: defaultOrder ? "order" : "general", orderId: defaultOrder ?? "", message: "" })
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [pending, start] = useTransition()
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const res = await openTicket(v)
          if (!res.ok) {
            setErrors(res.fieldErrors ?? {})
            return void toast.error(res.error)
          }
          toast.success(res.message)
          router.push(`/account/support/${res.data.id}`)
        })
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="t-category" label="What's it about?">
          <select id="t-category" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} className="h-11 w-full border border-input bg-white px-3 text-sm">
            {CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field id="t-order" label="Related order">
          <select id="t-order" value={v.orderId} onChange={(e) => setV({ ...v, orderId: e.target.value })} className="h-11 w-full border border-input bg-white px-3 text-sm">
            <option value="">None</option>
            {orders.map((o) => <option key={o.id} value={o.id}>{o.order_number}</option>)}
          </select>
        </Field>
      </div>
      <Field id="t-subject" label="Subject" required error={errors.subject}><Input id="t-subject" value={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} /></Field>
      <Field id="t-message" label="Message" required error={errors.message}><Textarea id="t-message" rows={6} value={v.message} onChange={(e) => setV({ ...v, message: e.target.value })} /></Field>
      <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Send request</Button>
    </form>
  )
}

export function TicketReply({ ticketId, closed }: { ticketId: string; closed: boolean }) {
  const [body, setBody] = useState("")
  const [pending, start] = useTransition()
  if (closed) return <p className="text-sm text-stone">This conversation is closed. Open a new request if you need more help.</p>
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const res = await replyToTicket(ticketId, body)
          if (res.ok) setBody("")
          else toast.error(res.error)
        })
      }}
    >
      <label htmlFor="reply" className="sr-only">Reply</label>
      <Textarea id="reply" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a reply…" />
      <Button type="submit" disabled={pending || !body.trim()}>{pending ? <Loader2 className="animate-spin" /> : <Send className="size-4" />} Send</Button>
    </form>
  )
}
