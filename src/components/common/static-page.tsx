import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getStaticPage } from "@/server/queries/content"
import { Markdown } from "./markdown"
import { formatDate } from "@/lib/format"

const BUILT_IN = new Set(["about", "shipping-policy", "returns-policy", "privacy-policy", "terms-and-conditions"])

export async function staticPageMetadata(slug: string): Promise<Metadata> {
  const p = await getStaticPage(slug)
  return p ? { title: p.seo_title ?? p.title, description: p.seo_description ?? p.summary ?? undefined, alternates: { canonical: BUILT_IN.has(slug) ? `/${slug}` : `/pages/${slug}` } } : { title: "Not found" }
}

/** Renders an admin-managed page from static_pages. */
export async function StaticPage({ slug, children }: { slug: string; children?: React.ReactNode }) {
  const p = await getStaticPage(slug)
  if (!p) notFound()
  return (
    <article className="container-page max-w-3xl pt-12 pb-16">
      <h1 className="display-lg">{p.title}</h1>
      {p.summary && <p className="mt-4 font-display text-xl text-stone italic">{p.summary}</p>}
      <p className="mt-4 text-xs text-stone">Last updated {formatDate(p.updated_at)}</p>
      <Markdown className="mt-10">{p.body_markdown}</Markdown>
      {children}
    </article>
  )
}
