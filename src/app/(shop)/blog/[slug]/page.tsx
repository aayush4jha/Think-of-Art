import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { getBlogPost, getBlogPosts } from "@/server/queries/content"
import { Markdown } from "@/components/common/markdown"
import { Breadcrumbs } from "@/components/common/breadcrumbs"
import { JsonLd } from "@/components/common/json-ld"
import { NewsletterBand } from "@/components/home/sections"
import { siteUrl } from "@/server/env"
import { formatDate } from "@/lib/format"

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params
  const p = await getBlogPost(slug)
  if (!p) return { title: "Story not found" }
  return { title: p.seo_title ?? p.title, description: p.seo_description ?? p.excerpt ?? undefined, alternates: { canonical: `/blog/${p.slug}` }, openGraph: { type: "article", publishedTime: p.published_at ?? undefined, images: p.cover_image_url ? [p.cover_image_url] : [] } }
}

export default function BlogPostPage(props: PageProps<"/blog/[slug]">) {
  return <Suspense fallback={<div className="container-page h-96 animate-pulse bg-muted" />}><Post {...props} /></Suspense>
}

async function Post({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params
  const p = await getBlogPost(slug)
  if (!p) notFound()
  const more = (await getBlogPosts({ limit: 4 })).items.filter((x) => x.slug !== p.slug).slice(0, 3)
  return (
    <article>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Article", headline: p.title, datePublished: p.published_at, author: { "@type": "Organization", name: p.author_name ?? "Think Of Art" }, image: p.cover_image_url ? [p.cover_image_url] : undefined }} />
      <header className="container-page max-w-3xl pt-10">
        <Breadcrumbs siteUrl={siteUrl} items={[{ name: "Journal", href: "/blog" }, { name: p.title, href: `/blog/${p.slug}` }]} />
        <p className="eyebrow mt-8">{formatDate(p.published_at)}{p.reading_minutes ? ` · ${p.reading_minutes} min read` : ""}</p>
        <h1 className="display-lg mt-3">{p.title}</h1>
        {p.excerpt && <p className="mt-4 font-display text-xl text-stone italic">{p.excerpt}</p>}
        {p.author_name && <p className="mt-4 text-sm text-stone">By {p.author_name}</p>}
      </header>
      {p.cover_image_url && <div className="container-page mt-10"><div className="relative mx-auto aspect-[16/9] max-w-5xl overflow-hidden bg-wall"><Image src={p.cover_image_url} alt="" fill priority sizes="(min-width: 1024px) 1024px, 100vw" className="object-cover" /></div></div>}
      <div className="container-page max-w-3xl py-12"><Markdown>{p.body_markdown}</Markdown>
        {p.tags.length > 0 && <div className="mt-10 flex flex-wrap gap-2">{p.tags.map((t) => <Link key={t} href={`/blog?tag=${encodeURIComponent(t)}`} className="border border-hairline px-3 py-1 text-xs hover:border-ink">{t}</Link>)}</div>}
      </div>
      {more.length > 0 && (
        <section className="container-page border-t border-hairline py-14">
          <h2 className="display-md mb-8">More from the journal</h2>
          <div className="grid gap-6 md:grid-cols-3">{more.map((m) => <Link key={m.slug} href={`/blog/${m.slug}`} className="group"><div className="relative aspect-[3/2] bg-wall">{m.cover_image_url && <Image src={m.cover_image_url} alt="" fill sizes="33vw" className="object-cover" />}</div><h3 className="mt-3 font-display text-xl group-hover:underline">{m.title}</h3></Link>)}</div>
        </section>
      )}
      <NewsletterBand title="Get the journal in your inbox" subtitle="New stories and guides, twice a month." />
    </article>
  )
}
