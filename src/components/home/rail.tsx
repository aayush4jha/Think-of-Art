import { ArtworkCard, type CardData } from "@/components/artwork/artwork-card"
import { SectionHeading } from "@/components/common/section-heading"

/** Horizontal scroll on mobile, grid on desktop. */
export function ArtworkRail({ title, subtitle, href, items, eyebrow }: { title: string; subtitle?: string | null; href?: string; items: CardData[]; eyebrow?: string }) {
  if (items.length === 0) return null
  return (
    <section className="container-page py-14 sm:py-20">
      <SectionHeading eyebrow={eyebrow} title={title} subtitle={subtitle} href={href} />
      <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-6 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {items.slice(0, 8).map((a) => (
          <ArtworkCard key={a.id} art={a} className="w-[68vw] shrink-0 snap-start sm:w-auto" sizes="(min-width: 1024px) 24vw, (min-width: 640px) 32vw, 68vw" />
        ))}
      </div>
    </section>
  )
}
