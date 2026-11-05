"use server"

import { refresh } from "next/cache"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { getViewer } from "@/server/auth"
import { rateLimit } from "@/server/services/rate-limit"
import { toActionError } from "@/server/errors"
import { sendEmail } from "@/server/email/send"
import { notifyAdmins } from "@/server/services/notify"
import { ARTWORK_INQUIRY_TOPICS } from "@/lib/constants"
import { normalizeIndianPhone } from "@/lib/india"

const SIGN_IN_REQUIRED = "SIGN_IN_REQUIRED"

export async function toggleWishlist(artworkId: string): Promise<ActionResult<{ wishlisted: boolean }>> {
  try {
    const id = z.string().uuid().parse(artworkId)
    const viewer = await getViewer()
    if (!viewer) return fail(SIGN_IN_REQUIRED)
    const supabase = await createClient()
    const { data: wl, error } = await supabase.from("wishlists").upsert({ user_id: viewer.id }, { onConflict: "user_id" }).select("id").single()
    if (error) throw error
    const { data: existing } = await supabase.from("wishlist_items").select("artwork_id").eq("wishlist_id", wl.id).eq("artwork_id", id).maybeSingle()
    if (existing) {
      await supabase.from("wishlist_items").delete().eq("wishlist_id", wl.id).eq("artwork_id", id)
      return ok({ wishlisted: false }, "Removed from your wishlist")
    }
    const { data: art } = await supabase.from("artworks").select("price_paise, sale_price_paise").eq("id", id).maybeSingle()
    if (!art) return fail("This artwork is no longer available.")
    const { error: insertError } = await supabase
      .from("wishlist_items")
      .insert({ wishlist_id: wl.id, artwork_id: id, price_at_add_paise: art.sale_price_paise ?? art.price_paise })
    if (insertError) throw insertError
    return ok({ wishlisted: true }, "Saved to your wishlist")
  } catch (err) {
    return toActionError(err, "Could not update your wishlist.")
  }
}

const newsletterSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  source: z.string().max(40).optional(),
})

export async function subscribeNewsletter(_: unknown, formData: FormData): Promise<ActionResult> {
  const parsed = newsletterSchema.safeParse({ email: formData.get("email"), source: formData.get("source") ?? undefined })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    await rateLimit("newsletter", 5, 600)
    const db = createAdminClient()
    const { data: existing } = await db.from("newsletter_subscribers").select("id, status").eq("email", parsed.data.email).maybeSingle()
    if (existing?.status === "subscribed") return ok(undefined, "You're already on the list — thank you!")
    if (existing) {
      await db.from("newsletter_subscribers").update({ status: "subscribed", unsubscribed_at: null, subscribed_at: new Date().toISOString() }).eq("id", existing.id)
    } else {
      const { error } = await db.from("newsletter_subscribers").insert({ email: parsed.data.email, source: parsed.data.source ?? "site" })
      if (error) throw error
    }
    return ok(undefined, "Thank you — you're subscribed.")
  } catch (err) {
    return toActionError(err, "Could not subscribe right now.")
  }
}

const inquirySchema = z.object({
  type: z.enum(["contact", "artwork", "advisor"]),
  artworkId: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Please enter your name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? normalizeIndianPhone(v) ?? v : undefined))
    .refine((v) => !v || /^\+?[0-9 ]{8,16}$/.test(v), "Enter a valid phone number"),
  subject: z.string().trim().max(160).optional(),
  topic: z.enum(ARTWORK_INQUIRY_TOPICS).optional(),
  message: z.string().trim().min(10, "Please write a little more").max(5000),
  website: z.string().max(0).optional(), // honeypot
})

export async function submitInquiry(_: unknown, formData: FormData): Promise<ActionResult> {
  const raw = Object.fromEntries([...formData.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, v === "" ? undefined : v]))
  const parsed = inquirySchema.safeParse(raw)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    await rateLimit("inquiry", 5, 600)
    const viewer = await getViewer()
    const d = parsed.data
    const subject = d.subject ?? (d.topic ? `Artwork question: ${d.topic}` : d.type === "advisor" ? "Advisor request" : "Contact form")
    const { data, error } = await createAdminClient()
      .from("inquiries")
      .insert({ type: d.type, artwork_id: d.artworkId ?? null, user_id: viewer?.id ?? null, name: d.name, email: d.email, phone: d.phone ?? null, subject, message: d.message })
      .select("id")
      .single()
    if (error) throw error
    await notifyAdmins({ title: `New ${d.type === "artwork" ? "artwork question" : "enquiry"}: ${subject}`, body: `${d.name} <${d.email}>`, link: `/admin/inquiries` })
    await sendEmail({
      to: d.email,
      template: "inquiry_received",
      data: { name: d.name, subject },
      related: { type: "inquiry", id: data.id },
    })
    return ok(undefined, "Thank you — our team will reply within one working day.")
  } catch (err) {
    return toActionError(err, "Could not send your message. Please try again.")
  }
}

export async function markNotificationsRead(ids?: string[]): Promise<ActionResult> {
  const viewer = await getViewer()
  if (!viewer) return fail(SIGN_IN_REQUIRED)
  const supabase = await createClient()
  let q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", viewer.id).is("read_at", null)
  if (ids?.length) q = q.in("id", ids.filter((i) => z.string().uuid().safeParse(i).success))
  await q
  refresh()
  return ok(undefined)
}
