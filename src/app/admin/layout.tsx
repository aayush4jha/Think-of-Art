import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { getViewer } from "@/server/auth"
import { AdminShell } from "@/components/admin/admin-shell"

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } }

/** Staff (admin/staff) and advisors only. Everything else 404s — the panel's existence is not advertised. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-sidebar/40" />}>
      <Gate>{children}</Gate>
    </Suspense>
  )
}

async function Gate({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer()
  if (!viewer || (!viewer.isStaff && !viewer.isAdvisor) || viewer.profile?.is_blocked) notFound()
  return (
    <AdminShell isAdmin={viewer.isAdmin} isStaff={viewer.isStaff} userName={viewer.profile?.full_name ?? viewer.email ?? ""}>
      {children}
    </AdminShell>
  )
}
