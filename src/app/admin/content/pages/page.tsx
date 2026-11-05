import Link from "next/link"
import { Suspense } from "react"
import { Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { formatDateTime } from "@/lib/format"

export const metadata = { title: "Pages" }

export default function PagesAdmin() {
  return (
    <>
      <PageHeader title="Pages" description="About, policies and other long-form pages. Have policy pages reviewed by your legal advisor." actions={<Button asChild size="sm"><Link href="/admin/content/pages/new"><Plus /> New page</Link></Button>} />
      <Suspense fallback={<div className="h-64 animate-pulse bg-muted" />}><List /></Suspense>
    </>
  )
}

async function List() {
  const supabase = await createClient()
  const { data } = await supabase.from("static_pages").select("id, slug, title, is_published, updated_at").order("title")
  return (
    <AdminTable head={<tr><th>Page</th><th>URL</th><th>Updated</th><th>Status</th></tr>}>
      {(data ?? []).map((p) => (
        <tr key={p.id}>
          <td><Link href={`/admin/content/pages/${p.id}`} className="font-medium hover:underline">{p.title}</Link></td>
          <td className="text-stone">/{p.slug}</td>
          <td className="text-stone">{formatDateTime(p.updated_at)}</td>
          <td><StatusBadge status={p.is_published ? "published" : "draft"} /></td>
        </tr>
      ))}
    </AdminTable>
  )
}
