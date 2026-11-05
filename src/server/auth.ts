import "server-only"
import { cache } from "react"
import { notFound, redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/types/database"

type Role = Database["public"]["Enums"]["app_role"]

export type Viewer = {
  id: string
  email: string | null
  emailConfirmed: boolean
  profile: Database["public"]["Tables"]["profiles"]["Row"] | null
  roles: Role[]
  isAdmin: boolean
  isStaff: boolean
  isAdvisor: boolean
}

/** Verified current user for this request (deduplicated across components). */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
  ])
  const roleList = (roles ?? []).map((r) => r.role)
  return {
    id: user.id,
    email: user.email ?? null,
    emailConfirmed: Boolean(user.email_confirmed_at),
    profile,
    roles: roleList,
    isAdmin: roleList.includes("admin"),
    isStaff: roleList.includes("admin") || roleList.includes("staff"),
    isAdvisor: roleList.includes("advisor"),
  }
})

export class AuthError extends Error {
  constructor(message = "You need to sign in to do that") {
    super(message)
    this.name = "AuthError"
  }
}

/** For pages: redirect to login (preserving the destination). */
export async function requireUser(next = "/account"): Promise<Viewer> {
  const viewer = await getViewer()
  if (!viewer) redirect(`/login?next=${encodeURIComponent(next)}`)
  if (viewer.profile?.is_blocked) redirect("/account-suspended")
  return viewer
}

/** For pages: hide the admin panel from anyone who is not staff. */
export async function requireStaffPage(): Promise<Viewer> {
  const viewer = await getViewer()
  if (!viewer) redirect("/login?next=/admin")
  if (!viewer.isStaff || viewer.profile?.is_blocked) notFound()
  return viewer
}

export async function requireAdminPage(): Promise<Viewer> {
  const viewer = await requireStaffPage()
  if (!viewer.isAdmin) notFound()
  return viewer
}


// --- Guards for server actions & route handlers (throw instead of redirect) ---

export async function assertUser(): Promise<Viewer> {
  const viewer = await getViewer()
  if (!viewer) throw new AuthError()
  if (viewer.profile?.is_blocked) throw new AuthError("Your account has been suspended. Please contact support.")
  return viewer
}

export async function assertStaff(): Promise<Viewer> {
  const viewer = await assertUser()
  if (!viewer.isStaff) throw new AuthError("You do not have permission to do that")
  return viewer
}

export async function assertAdmin(): Promise<Viewer> {
  const viewer = await assertUser()
  if (!viewer.isAdmin) throw new AuthError("Only administrators can do that")
  return viewer
}

export async function assertAdvisorOrStaff(): Promise<Viewer> {
  const viewer = await assertUser()
  if (!viewer.isStaff && !viewer.isAdvisor) throw new AuthError("You do not have permission to do that")
  return viewer
}

