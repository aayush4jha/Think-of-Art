import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ExternalLink } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/admin/ui"
import { BlogForm, type BlogValue } from "@/components/admin/catalog/content-ui"
import { isUuid } from "@/components/admin/catalog/params"

export const metadata = { title: "Edit post" }

export default function EditPostPage({ params }: PageProps<"/admin/content/blog/[id]">) {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Form params={params} /></Suspense>
    </div>
  )
}

async function Form({ params }: { params: PageProps<"/admin/content/blog/[id]">["params"] }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const supabase = await createClient()
  const { data } = await supabase.from("blog_posts").select("id, title, slug, excerpt, cover_image_url, body_markdown, author_name, tags, status, published_at, seo_title, seo_description").eq("id", id).maybeSingle()
  if (!data) notFound()
  return (
    <>
      <PageHeader title={data.title} back={{ href: "/admin/content/blog", label: "Blog" }} actions={data.status === "published" ? <Button asChild variant="outline" size="sm"><Link href={`/blog/${data.slug}`} target="_blank">View live <ExternalLink /></Link></Button> : undefined} />
      <BlogForm initial={data as BlogValue} />
    </>
  )
}
