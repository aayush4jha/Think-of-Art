"use server"

import { refresh, revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { addressSchema, phoneSchema } from "@/lib/validation/checkout"
import { emailSchema, passwordSchema } from "@/lib/validation/auth"
import { assertUser } from "@/server/auth"
import { siteUrl } from "@/server/env"
import { getSettings } from "@/server/settings"
import { rateLimit } from "@/server/services/rate-limit"
import { sendEmail } from "@/server/email/send"
import { notifyAdmins } from "@/server/services/notify"
import { TAGS } from "@/server/queries/catalog"
import { mapDbError, toActionError, UserFacingError } from "@/server/errors"

const uuid = z.string().uuid()

// ---------------------------------------------------------------- profile
const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name").max(120),
  phone: z.union([z.literal(""), phoneSchema]).optional(),
  avatarUrl: z.string().url().max(600).optional().or(z.literal("")),
  marketingOptIn: z.boolean(),
  notifyPriceDrops: z.boolean(),
  notifyOrderUpdates: z.boolean(),
})

export async function updateProfile(payload: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertUser()
    const d = parsed.data
    const { error } = await (await createClient())
      .from("profiles")
      .update({ full_name: d.fullName, phone: d.phone || null, avatar_url: d.avatarUrl || null, marketing_opt_in: d.marketingOptIn, notify_price_drops: d.notifyPriceDrops, notify_order_updates: d.notifyOrderUpdates })
      .eq("id", viewer.id)
    if (error) throw error
    refresh()
    return ok(undefined, "Profile updated")
  } catch (err) {
    return toActionError(err)
  }
}

export async function changeEmail(email: string): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(email)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertUser()
    await rateLimit("account:email", 3, 3600, viewer.id)
    const { error } = await (await createClient()).auth.updateUser({ email: parsed.data }, { emailRedirectTo: `${siteUrl}/auth/confirm?next=/account/settings` })
    if (error) return fail(error.message)
    return ok(undefined, "Check both your current and new inbox to confirm the change.")
  } catch (err) {
    return toActionError(err)
  }
}

export async function changePassword(payload: { current: string; next: string }): Promise<ActionResult> {
  const parsed = z.object({ current: z.string().min(1, "Enter your current password"), next: passwordSchema }).safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertUser()
    await rateLimit("account:password", 5, 900, viewer.id)
    const supabase = await createClient()
    const { error: reauth } = await supabase.auth.signInWithPassword({ email: viewer.email!, password: parsed.data.current })
    if (reauth) return fail("Your current password is incorrect.", { current: ["Incorrect password"] })
    const { error } = await supabase.auth.updateUser({ password: parsed.data.next })
    if (error) return fail(error.code === "same_password" ? "Choose a password you haven't used before." : error.message)
    return ok(undefined, "Password updated")
  } catch (err) {
    return toActionError(err)
  }
}

export async function deleteAccount(confirmation: string): Promise<ActionResult> {
  if (confirmation !== "DELETE") return fail('Type DELETE to confirm.')
  try {
    const viewer = await assertUser()
    if (viewer.isStaff) return fail("Staff accounts must be removed by an administrator.")
    const db = createAdminClient()
    const { count } = await db.from("orders").select("id", { count: "exact", head: true }).eq("user_id", viewer.id).in("status", ["pending_payment", "confirmed", "processing", "packed", "shipped", "out_for_delivery"])
    if ((count ?? 0) > 0) return fail("You have orders in progress. Please wait until they are delivered, or contact support.")
    // Orders are kept for accounting (user_id is set null); personal data cascades.
    const { error } = await db.auth.admin.deleteUser(viewer.id)
    if (error) throw error
    await (await createClient()).auth.signOut()
  } catch (err) {
    return toActionError(err, "Could not delete your account. Please contact support.")
  }
  redirect("/?account=deleted")
}

// ---------------------------------------------------------------- addresses
const addressInput = addressSchema.and(z.object({ id: uuid.optional(), label: z.string().trim().max(40).optional(), isDefault: z.boolean().optional() }))

export async function saveAddress(payload: unknown): Promise<ActionResult> {
  const parsed = addressInput.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertUser()
    const supabase = await createClient()
    const d = parsed.data
    const { count } = await supabase.from("addresses").select("id", { count: "exact", head: true }).eq("user_id", viewer.id)
    const makeDefault = d.isDefault || (count ?? 0) === 0
    if (makeDefault) await supabase.from("addresses").update({ is_default: false }).eq("user_id", viewer.id)
    const row = { user_id: viewer.id, label: d.label || null, full_name: d.fullName, phone: d.phone, line1: d.line1, line2: d.line2 || null, landmark: d.landmark || null, city: d.city, state: d.state, postal_code: d.postalCode, is_default: makeDefault }
    const { error } = d.id ? await supabase.from("addresses").update(row).eq("id", d.id).eq("user_id", viewer.id) : await supabase.from("addresses").insert(row)
    if (error) throw error
    refresh()
    return ok(undefined, "Address saved")
  } catch (err) {
    return toActionError(err)
  }
}

export async function deleteAddress(id: string): Promise<ActionResult> {
  try {
    const viewer = await assertUser()
    const supabase = await createClient()
    await supabase.from("addresses").delete().eq("id", uuid.parse(id)).eq("user_id", viewer.id)
    refresh()
    return ok(undefined, "Address removed")
  } catch (err) {
    return toActionError(err)
  }
}

export async function setDefaultAddress(id: string): Promise<ActionResult> {
  try {
    const viewer = await assertUser()
    const supabase = await createClient()
    await supabase.from("addresses").update({ is_default: false }).eq("user_id", viewer.id)
    await supabase.from("addresses").update({ is_default: true }).eq("id", uuid.parse(id)).eq("user_id", viewer.id)
    refresh()
    return ok(undefined)
  } catch (err) {
    return toActionError(err)
  }
}

// ---------------------------------------------------------------- orders
export async function cancelMyOrder(orderId: string, reason: string): Promise<ActionResult> {
  try {
    const viewer = await assertUser()
    const id = uuid.parse(orderId)
    const why = z.string().trim().min(3, "Tell us why you're cancelling").max(300).parse(reason)
    const supabase = await createClient()
    const { data: order } = await supabase.from("orders").select("id, order_number, email, customer_name, payment_status").eq("id", id).eq("user_id", viewer.id).maybeSingle()
    if (!order) return fail("Order not found.")
    const { error } = await createAdminClient().rpc("cancel_order", { p_order_id: id, p_reason: `Cancelled by customer: ${why}`, p_actor: viewer.id, p_by_customer: true })
    if (error) return fail(mapDbError(error.message) ?? "This order can no longer be cancelled.")
    const refundExpected = order.payment_status === "paid"
    await sendEmail({ to: order.email, template: "order_cancelled", data: { orderNumber: order.order_number, customerName: order.customer_name, orderUrl: `${siteUrl}/account/orders/${id}`, reason: why, refundExpected }, related: { type: "order", id } })
    await notifyAdmins({ title: `Order ${order.order_number} cancelled by customer${refundExpected ? " — refund due" : ""}`, link: `/admin/orders/${id}`, type: "order_cancelled" })
    revalidateTag(TAGS.artworkLists, "max")
    refresh()
    return ok(undefined, "Your order has been cancelled")
  } catch (err) {
    return toActionError(err)
  }
}

// ---------------------------------------------------------------- reviews
const reviewSchema = z.object({
  artworkId: uuid,
  rating: z.coerce.number().int().min(1, "Choose a rating").max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(10, "Please write at least a sentence").max(4000),
  imageUrls: z.array(z.string().url()).max(4).default([]),
})

export async function saveReview(payload: unknown): Promise<ActionResult> {
  const parsed = reviewSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertUser()
    await rateLimit("review", 10, 3600, viewer.id)
    const settings = await getSettings()
    const d = parsed.data
    const supabase = await createClient()
    if (settings.reviews.require_purchase) {
      const { count } = await createAdminClient()
        .from("order_items")
        .select("id, orders!inner(user_id, status, payment_status)", { count: "exact", head: true })
        .eq("artwork_id", d.artworkId)
        .eq("orders.user_id", viewer.id)
        .in("orders.payment_status", ["paid", "partially_refunded"])
      if (!count) throw new UserFacingError("Only collectors who bought this work can review it.")
    }
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    if (d.imageUrls.some((u) => !u.startsWith(`${supabaseUrl}/storage/v1/object/public/reviews/${viewer.id}/`))) throw new UserFacingError("Invalid review image.")
    const row = { artwork_id: d.artworkId, user_id: viewer.id, rating: d.rating, title: d.title || null, body: d.body, image_urls: d.imageUrls }
    const { data: existing } = await supabase.from("reviews").select("id").eq("artwork_id", d.artworkId).eq("user_id", viewer.id).maybeSingle()
    const { error } = existing ? await supabase.from("reviews").update(row).eq("id", existing.id) : await supabase.from("reviews").insert(row)
    if (error) return fail(mapDbError(error.message) ?? "Could not save your review.")
    revalidateTag(TAGS.reviews(d.artworkId), "max")
    revalidateTag(TAGS.artwork(d.artworkId), "max")
    refresh()
    return ok(undefined, settings.reviews.auto_approve ? "Thank you — your review is live." : "Thank you — your review will appear once approved.")
  } catch (err) {
    return toActionError(err)
  }
}

export async function deleteReview(id: string): Promise<ActionResult> {
  try {
    const viewer = await assertUser()
    const settings = await getSettings()
    if (!settings.reviews.allow_delete) return fail("Reviews can't be deleted. Contact support if something is wrong.")
    const supabase = await createClient()
    const { data } = await supabase.from("reviews").select("artwork_id").eq("id", uuid.parse(id)).eq("user_id", viewer.id).maybeSingle()
    if (!data) return fail("Review not found.")
    await supabase.from("reviews").delete().eq("id", id)
    revalidateTag(TAGS.reviews(data.artwork_id), "max")
    refresh()
    return ok(undefined, "Review deleted")
  } catch (err) {
    return toActionError(err)
  }
}

// ---------------------------------------------------------------- support
const ticketSchema = z.object({
  subject: z.string().trim().min(3, "Add a subject").max(200),
  category: z.enum(["order", "shipping", "returns", "payment", "artwork", "account", "general"]),
  orderId: uuid.optional().or(z.literal("")),
  message: z.string().trim().min(10, "Please describe the issue").max(5000),
})

export async function openTicket(payload: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = ticketSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertUser()
    await rateLimit("support:open", 5, 3600, viewer.id)
    const supabase = await createClient()
    const d = parsed.data
    if (d.orderId) {
      const { data: own } = await supabase.from("orders").select("id").eq("id", d.orderId).eq("user_id", viewer.id).maybeSingle()
      if (!own) return fail("Order not found.")
    }
    const { data: t, error } = await supabase.from("support_tickets").insert({ user_id: viewer.id, subject: d.subject, category: d.category, order_id: d.orderId || null, status: "open" }).select("id").single()
    if (error) throw error
    const { error: msgErr } = await supabase.from("support_messages").insert({ ticket_id: t.id, author_id: viewer.id, is_staff: false, body: d.message })
    if (msgErr) throw msgErr
    await notifyAdmins({ title: `New support request: ${d.subject}`, link: `/admin/support/${t.id}`, type: "support" })
    return ok({ id: t.id }, "Request sent — we'll reply by email and here.")
  } catch (err) {
    return toActionError(err)
  }
}

export async function replyToTicket(ticketId: string, body: string): Promise<ActionResult> {
  try {
    const viewer = await assertUser()
    const text = z.string().trim().min(1).max(5000).parse(body)
    await rateLimit("support:reply", 20, 3600, viewer.id)
    const supabase = await createClient()
    const { error } = await supabase.from("support_messages").insert({ ticket_id: uuid.parse(ticketId), author_id: viewer.id, is_staff: false, body: text })
    if (error) return fail("This conversation is closed.")
    await createAdminClient().from("support_tickets").update({ status: "open", last_message_at: new Date().toISOString() }).eq("id", ticketId).eq("user_id", viewer.id)
    await notifyAdmins({ title: "Customer replied to a support ticket", link: `/admin/support/${ticketId}`, type: "support" })
    refresh()
    return ok(undefined)
  } catch (err) {
    return toActionError(err)
  }
}

// ---------------------------------------------------------------- wishlist sharing
export async function setWishlistSharing(isPublic: boolean): Promise<ActionResult<{ url: string | null }>> {
  try {
    const viewer = await assertUser()
    const supabase = await createClient()
    const { data: wl } = await supabase.from("wishlists").upsert({ user_id: viewer.id }, { onConflict: "user_id" }).select("id, share_token").single()
    const token = wl!.share_token ?? (await import("node:crypto")).randomBytes(12).toString("hex")
    await supabase.from("wishlists").update({ is_public: isPublic, share_token: token }).eq("id", wl!.id)
    refresh()
    return ok({ url: isPublic ? `${siteUrl}/wishlist/shared/${token}` : null }, isPublic ? "Sharing link created" : "Wishlist is private")
  } catch (err) {
    return toActionError(err)
  }
}
