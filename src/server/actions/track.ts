"use server"

import { createHash, randomBytes } from "node:crypto"
import { z } from "zod"
import { createAdminClient } from "@/lib/supabase/admin"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { rateLimit } from "@/server/services/rate-limit"
import { toActionError } from "@/server/errors"

/**
 * Guest order lookup by order number + email. On a match, issues a fresh
 * access token (stored hashed) so the order page can be opened.
 */
export async function lookupOrder(_: unknown, formData: FormData): Promise<ActionResult<{ url: string }>> {
  const parsed = z.object({ orderNumber: z.string().trim().toUpperCase().regex(/^TOA\d{4,}$/, "Order numbers look like TOA10042"), email: z.string().trim().toLowerCase().email("Enter the email used at checkout") }).safeParse({ orderNumber: formData.get("orderNumber"), email: formData.get("email") })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    await rateLimit("track", 10, 900)
    const db = createAdminClient()
    const { data: order } = await db.from("orders").select("id, user_id").eq("order_number", parsed.data.orderNumber).eq("email", parsed.data.email).maybeSingle()
    if (!order) return fail("We couldn't find an order with those details.")
    if (order.user_id) return ok({ url: `/account/orders/${order.id}` })
    const token = randomBytes(24).toString("hex")
    await db.from("orders").update({ access_token_hash: createHash("sha256").update(token).digest("hex") }).eq("id", order.id)
    return ok({ url: `/orders/${order.id}?token=${token}` })
  } catch (err) {
    return toActionError(err)
  }
}
