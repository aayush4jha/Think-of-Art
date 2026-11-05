import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { Suspense } from "react"
import { getBlogPosts } from "@/server/queries/content"
import { PaginationLinks } from "@/components/catalog/pagination-links"
import { formatDate } from "@/lib/format"

export const metadata: Metadata = { title: "Journal — stories, guides & studio visits", description: "Guides for collectors, care advice and stories from the Think Of Art studio.", alternates: { canonical: "/blog" } }

export default function BlogPage({ searchParams }: PageProps<"/blog">) {
  return (
    <div className="container-page pt-12 pb-16">
      <p className="eyebrow">Journal</p>
      <h1 className="display-lg mt-3">Stories from the studio</h1>
      <Suspense fallback={<div className="mt-12 h-96 animate-pulse bg-muted" />}><Posts searchParams={searchParams} /></Suspense>
    </div>
  )
}

async function Posts({ searchParams }: { searchParams: PageProps<"/blog">["searchParams"] }) {
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const tag = typeof sp.tag === "string" ? sp.tag.slice(0, 40) : undefined
  const { items, pageCount } = await getBlogPosts({ page, limit: 9, tag })
  const [lead, ...rest] = items
  if (!lead) return <p className="mt-12 text-stone">No stories yet.</p>
  return (
    <>
      {tag && <p className="mt-4 text-sm text-stone">Tagged “{tag}” · <Link href="/blog" className="link-underline">All stories</Link></p>}
      <Link href={`/blog/${lead.slug}`} className="group mt-12 grid gap-8 md:grid-cols-2 md:items-center">
        <div className="relative aspect-[3/2] overflow-hidden bg-wall">{lead.cover_image_url && <Image src={lead.cover_image_url} alt="" fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.02]" />}</div>
        <div>
          <p className="eyebrow">{formatDate(lead.published_at)} · {lead.reading_minutes} min read</p>
          <h2 className="display-md mt-3 group-hover:underline underline-offset-4">{lead.title}</h2>
          {lead.excerpt && <p className="mt-3 text-stone">{lead.excerpt}</p>}
        </div>
      </Link>
      <div className="mt-16 grid gap-x-6 gap-y-12 md:grid-cols-3">
        {rest.map((p) => (
          <Link key={p.slug} href={`/blog/${p.slug}`} className="group block">
            <div className="relative aspect-[3/2] overflow-hidden bg-wall">{p.cover_image_url && <Image src={p.cover_image_url} alt="" fill sizes="(min-width: 768px) 32vw, 100vw" className="object-cover" />}</div>
            <p className="eyebrow mt-4">{formatDate(p.published_at)}</p>
            <h3 className="mt-2 font-display text-2xl leading-tight group-hover:underline underline-offset-4">{p.title}</h3>
            {p.excerpt && <p className="mt-2 line-clamp-2 text-sm text-stone">{p.excerpt}</p>}
          </Link>
        ))}
      </div>
      <PaginationLinks page={page} pageCount={pageCount} sp={sp} basePath="/blog" />
    </>
  )
}
