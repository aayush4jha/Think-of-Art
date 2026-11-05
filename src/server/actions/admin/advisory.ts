"use server"

import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { assertAdvisorOrStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { sendEmail } from "@/server/email/send"
import { siteUrl } from "@/server/env"
import { toActionError } from "@/server/errors"

const uuid = z.string().uuid()

export async function assignAdvisory(requestId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = z.union([z.literal(""), uuid]).safeParse(fd.get("assignedTo") ?? "")
  if (!parsed.success) return fail("Choose a team member.")
  try {
    const viewer = await assertAdvisorOrStaff()
    const supabase = await createClient()
    const { data: r } = await supabase.from("advisory_requests").select("status, name").eq("id", uuid.parse(requestId)).single()
    if (!r) return fail("Request not found.")
    const { error } = await supabase
      .from("advisory_requests")
      .update({ assigned_to: parsed.data || null, ...(r.status === "new" && parsed.data ? { status: "assigned" as const } : {}) })
      .eq("id", requestId)
    if (error) throw error
    await audit(viewer, "advisory.assign", "advisory_request", requestId, `${r.name} → ${parsed.data || "unassigned"}`)
    return ok(undefined, parsed.data ? "Advisor assigned" : "Unassigned")
  } catch (err) {
    return toActionError(err)
  }
}

export async function setAdvisoryStatus(requestId: string, status: "new" | "assigned" | "in_progress" | "responded" | "closed"): Promise<ActionResult> {
  try {
    const viewer = await assertAdvisorOrStaff()
    const s = z.enum(["new", "assigned", "in_progress", "responded", "closed"]).parse(status)
    const supabase = await createClient()
    const { error } = await supabase.from("advisory_requests").update({ status: s }).eq("id", uuid.parse(requestId))
    if (error) throw error
    await audit(viewer, "advisory.status", "advisory_request", requestId, s)
    return ok(undefined, `Marked ${s.replace("_", " ")}`)
  } catch (err) {
    return toActionError(err)
  }
}

const respondSchema = z.object({
  message: z.string().trim().min(10, "Write a short personal note").max(5000),
  artworkIds: z.array(uuid).max(12),
})

export async function respondToAdvisory(requestId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = respondSchema.safeParse({ message: fd.get("message"), artworkIds: fd.getAll("artworkIds").map(String) })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertAdvisorOrStaff()
    const id = uuid.parse(requestId)
    const supabase = await createClient()
    const { data: req } = await supabase.from("advisory_requests").select("id, name, email, user_id").eq("id", id).single()
    if (!req) return fail("Request not found.")
    const { data: arts } = parsed.data.artworkIds.length
      ? await supabase.from("artwork_cards").select("id, slug, title, effective_price_paise").in("id", parsed.data.artworkIds).eq("status", "published")
      : { data: [] }
    const ordered = parsed.data.artworkIds.map((aid) => (arts ?? []).find((a) => a.id === aid)).filter((a): a is NonNullable<typeof a> => Boolean(a))

    await supabase.from("advisory_recommendations").delete().eq("request_id", id)
    if (ordered.length) {
      const { error } = await supabase.from("advisory_recommendations").insert(ordered.map((a, k) => ({ request_id: id, artwork_id: a.id!, sort_order: k })))
      if (error) throw error
    }
    const { error } = await supabase
      .from("advisory_requests")
      .update({ response_message: parsed.data.message, status: "responded", responded_at: new Date().toISOString(), assigned_to: viewer.id })
      .eq("id", id)
    if (error) throw error

    const res = await sendEmail({
      to: req.email,
      template: "advisory_response",
      data: {
        name: req.name,
        message: parsed.data.message,
        requestUrl: req.user_id ? `${siteUrl}/account/advisory` : `${siteUrl}/advisory`,
        recommendations: ordered.map((a) => ({ title: a.title!, url: `${siteUrl}/artwork/${a.slug}`, pricePaise: a.effective_price_paise! })),
      },
      related: { type: "advisory_request", id },
    })
    await audit(viewer, "advisory.respond", "advisory_request", id, `${ordered.length} recommendation(s) to ${req.email}`)
    return ok(undefined, res.status === "sent" ? "Shortlist sent to the customer." : res.status === "skipped" ? "Response saved. Email not sent: no email provider configured." : "Response saved, but the email failed — see the email log.")
  } catch (err) {
    return toActionError(err)
  }
}

/** Artwork search for the recommendation picker. */
export async function searchArtworksForPicker(q: string): Promise<ActionResult<{ id: string; title: string; price: number; image: string | null }[]>> {
  try {
    await assertAdvisorOrStaff()
    const term = z.string().trim().max(60).parse(q).replace(/[%,()"]/g, "")
    const supabase = await createClient()
    let query = supabase.from("artwork_cards").select("id, title, effective_price_paise, image_url").eq("status", "published").gt("stock_quantity", 0).limit(12)
    if (term) query = query.ilike("title", `%${term}%`)
    const { data } = await query
    return ok((data ?? []).map((a) => ({ id: a.id!, title: a.title!, price: a.effective_price_paise!, image: a.image_url })))
  } catch (err) {
    return toActionError(err)
  }
}

// --- Inquiries ---------------------------------------------------------------
export async function replyToInquiry(inquiryId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = z.object({ message: z.string().trim().min(5, "Write a reply").max(5000), close: z.boolean() }).safeParse({ message: fd.get("message"), close: fd.get("close") === "on" })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertAdvisorOrStaff()
    const id = uuid.parse(inquiryId)
    const supabase = await createClient()
    const { data: q } = await supabase.from("inquiries").select("id, name, email, subject, artwork:artworks(slug)").eq("id", id).single()
    if (!q) return fail("Inquiry not found.")
    const res = await sendEmail({
      to: q.email,
      template: "support_reply",
      data: { name: q.name, subject: q.subject ?? "Your enquiry", message: parsed.data.message, ticketUrl: q.artwork ? `${siteUrl}/artwork/${q.artwork.slug}` : `${siteUrl}/contact` },
      related: { type: "inquiry", id },
    })
    const { error } = await supabase.from("inquiries").update({ staff_reply: parsed.data.message, replied_at: new Date().toISOString(), status: parsed.data.close ? "closed" : "in_progress" }).eq("id", id)
    if (error) throw error
    await audit(viewer, "inquiry.reply", "inquiry", id, `${q.email} (${res.status})`)
    return ok(undefined, res.status === "sent" ? "Reply emailed." : res.status === "skipped" ? "Reply saved. Email not sent: no email provider configured." : "Reply saved, but the email failed — see the email log.")
  } catch (err) {
    return toActionError(err)
  }
}

export async function setInquiryStatus(inquiryId: string, status: "new" | "in_progress" | "closed"): Promise<ActionResult> {
  try {
    const viewer = await assertAdvisorOrStaff()
    const supabase = await createClient()
    const { error } = await supabase.from("inquiries").update({ status: z.enum(["new", "in_progress", "closed"]).parse(status) }).eq("id", uuid.parse(inquiryId))
    if (error) throw error
    await audit(viewer, "inquiry.status", "inquiry", inquiryId, status)
    return ok(undefined, `Marked ${status.replace("_", " ")}`)
  } catch (err) {
    return toActionError(err)
  }
}
