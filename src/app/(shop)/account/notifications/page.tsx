import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { NotificationList } from "@/components/account/notification-list"
import { formatDateTime } from "@/lib/format"

export const metadata = { title: "Notifications" }

export default async function NotificationsPage() {
  const viewer = await requireUser("/account/notifications")
  const { data } = await (await createClient()).from("notifications").select("id, title, body, link, read_at, created_at").eq("user_id", viewer.id).order("created_at", { ascending: false }).limit(100)
  return <NotificationList items={(data ?? []).map((n) => ({ ...n, created_label: formatDateTime(n.created_at) }))} />
}
