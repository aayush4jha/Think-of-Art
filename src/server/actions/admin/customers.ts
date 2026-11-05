"use server"

import { z } from "zod"
import { createAdminClient } from "@/lib/supabase/admin"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { assertStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { toActionError } from "@/server/errors"

const schema = z.object({ block: z.boolean(), reason: z.string().trim().max(300).optional() })

/** Block or unblock a customer: profile flag (app checks) + Supabase Auth ban (session refresh). */
export async function setCustomerBlocked(userId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = schema.safeParse({ block: fd.get("block") === "1", reason: fd.get("reason") || undefined })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const id = z.string().uuid().parse(userId)
    if (id === viewer.id) return fail("You can't block your own account.")
    const db = createAdminClient()
    const { data: roles } = await db.from("user_roles").select("role").eq("user_id", id)
    if ((roles ?? []).some((r) => r.role === "admin" || r.role === "staff") && !viewer.isAdmin) return fail("Only administrators can block team members.")
    if (parsed.data.block && !parsed.data.reason) return fail("Give a reason for blocking.", { reason: ["Required"] })

    const { error: authErr } = await db.auth.admin.updateUserById(id, { ban_duration: parsed.data.block ? "876000h" : "none" })
    if (authErr) return fail(`Could not update the login: ${authErr.message}`)
    const { error } = await db.from("profiles").update({ is_blocked: parsed.data.block, blocked_reason: parsed.data.block ? parsed.data.reason ?? null : null }).eq("id", id)
    if (error) throw error
    await audit(viewer, parsed.data.block ? "customer.block" : "customer.unblock", "profile", id, parsed.data.reason)
    return ok(undefined, parsed.data.block ? "Account blocked — they can no longer sign in." : "Account unblocked")
  } catch (err) {
    return toActionError(err)
  }
}
