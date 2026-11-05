import type { Metadata } from "next"
import { Suspense } from "react"
import { StaticPage, staticPageMetadata } from "@/components/common/static-page"

/** Public URL for custom CMS pages created in Admin → Content → Pages. */
export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const { slug } = await params
  return staticPageMetadata(slug)
}

export default function CustomPage(props: PageProps<"/pages/[slug]">) {
  return (
    <Suspense fallback={<div className="container-page h-96 animate-pulse bg-muted" />}>
      <Content {...props} />
    </Suspense>
  )
}

async function Content({ params }: PageProps<"/pages/[slug]">) {
  const { slug } = await params
  return <StaticPage slug={slug} />
}
