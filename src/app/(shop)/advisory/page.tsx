import type { Metadata } from "next"
import { Suspense } from "react"
import { getNavigation } from "@/server/queries/catalog"
import { getViewer } from "@/server/auth"
import { AdvisoryForm } from "@/components/forms/advisory-form"

export const metadata: Metadata = { title: "Free art advisory", description: "Tell us about your room, wall and budget — an art advisor will send a personal shortlist of original works, free of charge.", alternates: { canonical: "/advisory" } }

export default async function AdvisoryPage() {
  const nav = await getNavigation()
  return (
    <div className="container-page grid gap-12 pt-12 pb-16 lg:grid-cols-[1fr_1.4fr]">
      <div className="lg:sticky lg:top-[150px] lg:self-start">
        <p className="eyebrow">Complimentary service</p>
        <h1 className="display-lg mt-3">Art advisory</h1>
        <p className="mt-4 text-stone">Choosing art for a real room is different from browsing. Tell us about your space and an advisor will send a personal shortlist — with works shown to scale on your wall.</p>
        <ol className="mt-8 space-y-4 text-sm">
          {["Share your room, wall size and budget", "An advisor curates 5–10 works for you", "See them to scale and ask anything", "We handle framing, delivery and hanging advice"].map((s, i) => (
            <li key={s} className="flex gap-4"><span className="font-display text-2xl text-stone">{i + 1}</span><span className="pt-1.5">{s}</span></li>
          ))}
        </ol>
      </div>
      <div className="border border-hairline bg-white p-6 sm:p-10">
        <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}>
          <FormWithPrefill styles={nav.styles} colors={nav.colors} mediums={nav.mediums} />
        </Suspense>
      </div>
    </div>
  )
}

async function FormWithPrefill(props: { styles: { slug: string; name: string }[]; colors: { slug: string; name: string; hex_color: string | null }[]; mediums: { slug: string; name: string }[] }) {
  const viewer = await getViewer()
  return <AdvisoryForm {...props} prefill={{ name: viewer?.profile?.full_name ?? "", email: viewer?.email ?? "" }} />
}
