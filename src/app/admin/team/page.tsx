import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { AdminTable, PageHeader } from "@/components/admin/ui"
import { GrantRoleForm, RevokeRole } from "@/components/admin/catalog/team-ui"
import { requireAdminPage } from "@/server/auth"
import { formatDate } from "@/lib/format"

export const metadata = { title: "Team & roles" }

export default function TeamPage() {
  return (
    <>
      <PageHeader title="Team & roles" description="Who can access the admin panel. Every change is audit-logged." />
      <Suspense fallback={<div className="h-64 animate-pulse bg-muted" />}><Content /></Suspense>
    </>
  )
}

async function Content() {
  const viewer = await requireAdminPage()
  const supabase = await createClient()
  const { data: roles } = await supabase.from("user_roles").select("user_id, role, created_at").in("role", ["admin", "staff", "advisor"]).order("created_at")
  const ids = [...new Set((roles ?? []).map((r) => r.user_id))]
  const { data: profiles } = ids.length ? await supabase.from("profiles").select("id, full_name, email, last_seen_at").in("id", ids) : { data: [] }
  const people = (profiles ?? [])
    .map((p) => ({ ...p, roles: (roles ?? []).filter((r) => r.user_id === p.id) }))
    .sort((a, b) => Number(b.roles.some((r) => r.role === "admin")) - Number(a.roles.some((r) => r.role === "admin")) || (a.full_name ?? "").localeCompare(b.full_name ?? ""))
  return (
    <div className="space-y-6">
      <GrantRoleForm />
      <AdminTable head={<tr><th>Person</th><th>Roles</th><th>Since</th></tr>}>
        {people.map((p) => (
          <tr key={p.id}>
            <td><span className="font-medium">{p.full_name ?? "—"}</span>{p.id === viewer.id && <span className="ml-2 text-xs text-stone">(you)</span>}<span className="block text-xs text-stone">{p.email}</span></td>
            <td><div className="flex flex-wrap gap-1.5">{p.roles.map((r) => <RevokeRole key={r.role} userId={p.id} role={r.role as "admin" | "staff" | "advisor"} name={p.full_name ?? p.email ?? "this user"} />)}</div></td>
            <td className="text-stone">{formatDate(p.roles[0]?.created_at)}</td>
          </tr>
        ))}
      </AdminTable>
    </div>
  )
}
