import "server-only"
import { notFound } from "next/navigation"
import { getViewer } from "@/server/auth"

/** Page guard for areas shared by staff and art advisors. */
export async function requireAdvisorOrStaffPage() {
  const v = await getViewer()
  if (!v || (!v.isStaff && !v.isAdvisor) || v.profile?.is_blocked) notFound()
  return v
}
