import Image from "next/image"
import Link from "next/link"
import { Suspense } from "react"
import { Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { Empty, ListToolbar } from "@/components/admin/catalog/common"
import { ilikeTerm, listParams } from "@/components/admin/catalog/params"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { formatDate } from "@/lib/format"
import type { RawSearchParams } from "@/lib/catalog-params"

export const metadata = { title: "Blog" }

export default function BlogAdminPage({ searchParams }: PageProps<"/admin/content/blog">) {
  return (
    <>
      <PageHeader title="Blog" description="Stories, guides and studio visits for the journal." actions={<Button asChild size="sm"><Link href="/admin/content/blog/new"><Plus /> New post</Link></Button>} />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><List searchParams={searchParams} /></Suspense>
    </>
  )
}

async function List({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams
  const { str, page, from, to, pageSize } = listParams(sp)
  const supabase = await createClient()
  let q = supabase.from("blog_posts").select("id, slug, title, cover_image_url, status, published_at, author_name, tags, updated_at", { count: "exact" })
  const status = str("status")
  if (status === "draft" || status === "published") q = q.eq("status", status)
  if (str("q")) q = q.ilike("title", ilikeTerm(str("q")!))
  const { data, count } = await q.order("updated_at", { ascending: false }).range(from, to)
  return (
    <>
      <ListToolbar searchPlaceholder="Search titles" filters={[{ name: "status", label: "Status", options: [{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }] }]} />
      <AdminTable head={<tr><th>Post</th><th>Author</th><th>Tags</th><th>Published</th><th>Status</th></tr>} empty={(data ?? []).length === 0 ? <Empty>No posts yet.</Empty> : undefined}>
        {(data ?? []).map((p) => (
          <tr key={p.id}>
            <td><Link href={`/admin/content/blog/${p.id}`} className="flex items-center gap-3"><span className="relative h-10 w-14 shrink-0 bg-wall">{p.cover_image_url && <Image src={p.cover_image_url} alt="" fill sizes="56px" className="object-cover" />}</span><span className="font-medium hover:underline">{p.title}</span></Link></td>
            <td className="text-stone">{p.author_name ?? "—"}</td>
            <td className="text-xs text-stone">{p.tags.join(", ")}</td>
            <td className="text-stone">{p.published_at ? formatDate(p.published_at) : "—"}</td>
            <td><StatusBadge status={p.status} /></td>
          </tr>
        ))}
      </AdminTable>
      <PaginationLinks page={page} pageCount={Math.ceil((count ?? 0) / pageSize)} sp={sp} basePath="/admin/content/blog" />
    </>
  )
}
