"use server"

import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { assertAdmin } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { toActionError } from "@/server/errors"

const ROLES = ["admin", "staff", "advisor"] as const

export async function grantRole(email: string, role: (typeof ROLES)[number]): Promise<ActionResult> {
  const parsed = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email"), role: z.enum(ROLES) }).safeParse({ email, role })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertAdmin()
    const supabase = await createClient()
    const { data: profile } = await supabase.from("profiles").select("id, full_name, is_blocked").eq("email", parsed.data.email).maybeSingle()
    if (!profile) return fail("No account exists with that email. Ask them to create an account first.", { email: ["No account"] })
    if (profile.is_blocked) return fail("This account is suspended.")
    const { error } = await supabase.from("user_roles").upsert({ user_id: profile.id, role, granted_by: viewer.id }, { onConflict: "user_id,role", ignoreDuplicates: true })
    if (error) throw error
    await audit(viewer, "role.grant", "user", profile.id, `${parsed.data.email} → ${role}`)
    return ok(undefined, `${profile.full_name ?? parsed.data.email} is now ${role === "admin" ? "an admin" : role === "advisor" ? "an advisor" : `${role}`}`)
  } catch (err) {
    return toActionError(err)
  }
}

export async function revokeRole(userId: string, role: (typeof ROLES)[number]): Promise<ActionResult> {
  const parsed = z.object({ userId: z.string().uuid(), role: z.enum(ROLES) }).safeParse({ userId, role })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertAdmin()
    if (role === "admin" && userId === viewer.id) return fail("You can't remove your own admin access. Ask another admin.")
    const supabase = await createClient()
    if (role === "admin") {
      const { count } = await supabase.from("user_roles").select("user_id", { count: "exact", head: true }).eq("role", "admin")
      if ((count ?? 0) <= 1) return fail("There must always be at least one admin.")
    }
    const { error } = await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role)
    if (error) throw error
    await audit(viewer, "role.revoke", "user", userId, role)
    return ok(undefined, "Role removed")
  } catch (err) {
    return toActionError(err)
  }
}
