"use server"

import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { assertStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { sendEmail } from "@/server/email/send"
import { siteUrl } from "@/server/env"
import { toActionError } from "@/server/errors"
import { markdownToEmailHtml } from "@/components/admin/sales/markdown-email"

const uuid = z.string().uuid()
const MAX_RECIPIENTS_PER_SEND = 2000

export async function unsubscribeSubscriber(id: string): Promise<ActionResult> {
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { data, error } = await supabase.from("newsletter_subscribers").update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() }).eq("id", uuid.parse(id)).select("email").single()
    if (error) throw error
    await audit(viewer, "newsletter.unsubscribe", "newsletter_subscriber", id, data.email)
    return ok(undefined, "Unsubscribed")
  } catch (err) {
    return toActionError(err)
  }
}

const campaignSchema = z.object({
  id: z.union([z.literal(""), uuid]).transform((v) => v || null),
  subject: z.string().trim().min(3, "Enter a subject").max(150),
  preheader: z.string().trim().max(150).optional(),
  body: z.string().trim().min(20, "Write the newsletter").max(50000),
})

export async function saveCampaign(_: unknown, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const parsed = campaignSchema.safeParse({ id: fd.get("id") ?? "", subject: fd.get("subject"), preheader: fd.get("preheader") || undefined, body: fd.get("body") })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const row = { subject: parsed.data.subject, preheader: parsed.data.preheader ?? null, body_markdown: parsed.data.body }
    if (parsed.data.id) {
      const { data: c } = await supabase.from("newsletter_campaigns").select("status").eq("id", parsed.data.id).single()
      if (c && c.status !== "draft" && c.status !== "failed") return fail("Sent campaigns can't be edited.")
    }
    const res = parsed.data.id
      ? await supabase.from("newsletter_campaigns").update(row).eq("id", parsed.data.id).select("id").single()
      : await supabase.from("newsletter_campaigns").insert({ ...row, created_by: viewer.id }).select("id").single()
    if (res.error) throw res.error
    await audit(viewer, parsed.data.id ? "newsletter.campaign.update" : "newsletter.campaign.create", "newsletter_campaign", res.data.id, parsed.data.subject)
    return ok({ id: res.data.id }, "Draft saved")
  } catch (err) {
    return toActionError(err)
  }
}

/**
 * Send a campaign to every subscribed address. Counts are honest: only emails
 * the provider accepted count as sent; with no provider configured nothing is
 * sent and the campaign is marked failed.
 */
export async function sendCampaign(id: string): Promise<ActionResult> {
  try {
    const viewer = await assertStaff()
    const cid = uuid.parse(id)
    const db = createAdminClient()
    const { data: c } = await db.from("newsletter_campaigns").select("*").eq("id", cid).single()
    if (!c) return fail("Campaign not found.")
    if (c.status === "sending" || c.status === "sent") return fail(`This campaign is already ${c.status}.`)
    const { data: subs } = await db.from("newsletter_subscribers").select("email, unsubscribe_token").eq("status", "subscribed").order("subscribed_at").limit(MAX_RECIPIENTS_PER_SEND)
    if (!subs?.length) return fail("There are no subscribed recipients.")

    await db.from("newsletter_campaigns").update({ status: "sending", recipient_count: subs.length, sent_count: 0 }).eq("id", cid)
    const html = markdownToEmailHtml(c.body_markdown)
    let sent = 0, skipped = 0, failed = 0
    for (const s of subs) {
      const r = await sendEmail({
        to: s.email,
        template: "newsletter",
        data: { subject: c.subject, html, unsubscribeUrl: `${siteUrl}/newsletter/unsubscribe?token=${s.unsubscribe_token}` },
        related: { type: "newsletter_campaign", id: cid },
      })
      if (r.status === "sent") sent++
      else if (r.status === "skipped") skipped++
      else failed++
    }
    await db.from("newsletter_campaigns").update({ status: sent > 0 ? "sent" : "failed", sent_count: sent, sent_at: sent > 0 ? new Date().toISOString() : null }).eq("id", cid)
    await audit(viewer, "newsletter.campaign.send", "newsletter_campaign", cid, `${c.subject}: ${sent} sent, ${skipped} skipped, ${failed} failed of ${subs.length}`)
    if (sent === 0) return fail(skipped === subs.length ? `Nothing was sent: no email provider is configured (${skipped} recorded as skipped).` : `Nothing was sent: ${failed} failed, ${skipped} skipped. Check the email log.`)
    return ok(undefined, `Sent to ${sent} of ${subs.length} subscribers${failed ? ` · ${failed} failed` : ""}${skipped ? ` · ${skipped} skipped` : ""}.`)
  } catch (err) {
    return toActionError(err)
  }
}
