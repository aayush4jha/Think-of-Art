"use server"

import { revalidateTag } from "next/cache"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { assertStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { TAGS } from "@/server/queries/catalog"
import { toActionError } from "@/server/errors"
import { uuid } from "./catalog-shared"

export async function moderateReview(id: string, status: "approved" | "rejected", note?: string): Promise<ActionResult> {
  const parsed = z.object({ id: uuid, status: z.enum(["approved", "rejected"]), note: z.string().trim().max(1000).optional() }).safeParse({ id, status, note })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { data, error } = await supabase
      .from("reviews")
      .update({ status, moderation_note: parsed.data.note || null, moderated_by: viewer.id, moderated_at: new Date().toISOString() })
      .eq("id", id)
      .select("artwork_id, title")
      .maybeSingle()
    if (error) throw error
    if (!data) return fail("Review not found.")
    await audit(viewer, `review.${status === "approved" ? "approve" : "reject"}`, "review", id, data.title ?? undefined, { note: parsed.data.note })
    revalidateTag(TAGS.reviews(data.artwork_id), "max")
    revalidateTag(TAGS.artwork(data.artwork_id), "max")
    revalidateTag(TAGS.artworkLists, "max")
    return ok(undefined, status === "approved" ? "Review published" : "Review rejected")
  } catch (err) {
    return toActionError(err)
  }
}

export async function deleteReview(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return fail("Invalid review.")
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { data, error } = await supabase.from("reviews").delete().eq("id", id).select("artwork_id").maybeSingle()
    if (error) throw error
    if (data) {
      revalidateTag(TAGS.reviews(data.artwork_id), "max")
      revalidateTag(TAGS.artwork(data.artwork_id), "max")
    }
    await audit(viewer, "review.delete", "review", id)
    return ok(undefined, "Review deleted")
  } catch (err) {
    return toActionError(err)
  }
}
