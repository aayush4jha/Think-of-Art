"use server"

import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { assertStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { notifyUser } from "@/server/services/notify"
import { sendEmail } from "@/server/email/send"
import { siteUrl } from "@/server/env"
import { toActionError } from "@/server/errors"

const uuid = z.string().uuid()
const STATUS = z.enum(["open", "awaiting_customer", "resolved", "closed"])

export async function replyToTicket(ticketId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = z.object({ body: z.string().trim().min(1, "Write a reply").max(5000), status: STATUS }).safeParse({ body: fd.get("body"), status: fd.get("status") ?? "awaiting_customer" })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const id = uuid.parse(ticketId)
    const supabase = await createClient()
    const { data: t } = await supabase.from("support_tickets").select("id, subject, user_id").eq("id", id).single()
    if (!t) return fail("Ticket not found.")
    const { error } = await supabase.from("support_messages").insert({ ticket_id: id, author_id: viewer.id, is_staff: true, body: parsed.data.body })
    if (error) throw error
    await supabase.from("support_tickets").update({ status: parsed.data.status, last_message_at: new Date().toISOString() }).eq("id", id)
    const { data: owner } = await supabase.from("profiles").select("email, full_name").eq("id", t.user_id).single()
    const url = `${siteUrl}/account/support/${id}`
    await notifyUser(t.user_id, { type: "support_reply", title: `Reply: ${t.subject}`, body: parsed.data.body.slice(0, 140), link: `/account/support/${id}` })
    const res = owner?.email
      ? await sendEmail({ to: owner.email, template: "support_reply", data: { name: owner.full_name ?? "there", subject: t.subject, message: parsed.data.body, ticketUrl: url }, related: { type: "support_ticket", id } })
      : { status: "skipped" as const }
    await audit(viewer, "support.reply", "support_ticket", id, `${t.subject} → ${parsed.data.status}`)
    return ok(undefined, res.status === "sent" ? "Reply sent and emailed." : res.status === "skipped" ? "Reply posted (customer notified in-app; email not sent: no provider)." : "Reply posted; the email failed — see the email log.")
  } catch (err) {
    return toActionError(err)
  }
}

export async function setTicketStatus(ticketId: string, status: z.infer<typeof STATUS>): Promise<ActionResult> {
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { error } = await supabase.from("support_tickets").update({ status: STATUS.parse(status) }).eq("id", uuid.parse(ticketId))
    if (error) throw error
    await audit(viewer, "support.status", "support_ticket", ticketId, status)
    return ok(undefined, `Ticket ${status.replace("_", " ")}`)
  } catch (err) {
    return toActionError(err)
  }
}
