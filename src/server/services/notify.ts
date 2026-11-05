import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import { getSettings } from "@/server/settings"

/** In-app notification to every admin/staff user. */
export async function notifyAdmins(n: { title: string; body?: string; link?: string; type?: string }) {
  const db = createAdminClient()
  const { data: staff } = await db.from("user_roles").select("user_id").in("role", ["admin", "staff"])
  const ids = [...new Set((staff ?? []).map((s) => s.user_id))]
  if (ids.length === 0) return
  const { error } = await db.from("notifications").insert(
    ids.map((user_id) => ({ user_id, type: n.type ?? "admin", title: n.title, body: n.body ?? null, link: n.link ?? null }))
  )
  if (error) console.error("[notify] admins", error.message)
}

/** Admin email recipients from settings (falls back to the support address). */
export async function adminEmailRecipients(): Promise<string[]> {
  const s = await getSettings()
  return s.email.admin_notification_emails.length ? s.email.admin_notification_emails : [s.general.support_email]
}

export async function notifyUser(userId: string, n: { title: string; body?: string; link?: string; type: string }) {
  const { error } = await createAdminClient().from("notifications").insert({ user_id: userId, type: n.type, title: n.title, body: n.body ?? null, link: n.link ?? null })
  if (error) console.error("[notify] user", error.message)
}
