import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { Award, PackageCheck, RotateCcw, ShieldCheck } from "lucide-react"
import { getApprovedReviews, getArtworkBySlug, getSimilarArtworks, type ArtworkDetail } from "@/server/queries/catalog"
import { getSettings } from "@/server/settings"
import { siteUrl } from "@/server/env"
import { ArtworkGallery } from "@/components/artwork/gallery"
import { AddToCartButton } from "@/components/artwork/add-to-cart-button"
import { AvailabilityLabel } from "@/components/artwork/badges"
import { Price } from "@/components/artwork/price"
import { DeliveryEstimate, PurchasePanel, ShareButton } from "@/components/artwork/purchase-panel"
import { InquiryDialog } from "@/components/artwork/inquiry-dialog"
import { ClientArtworkRail, ViewTracker } from "@/components/artwork/recent-artworks"
import { ArtworkRail } from "@/components/home/rail"
import { Breadcrumbs } from "@/components/common/breadcrumbs"
import { JsonLd } from "@/components/common/json-ld"
import { StarRating } from "@/components/common/star-rating"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { EDITION_LABELS, ORIENTATION_LABELS } from "@/lib/constants"
import { formatDate, formatDimensions, truncate } from "@/lib/format"

export async function generateMetadata({ params }: PageProps<"/artwork/[slug]">): Promise<Metadata> {
  const { slug } = await params
  const a = await getArtworkBySlug(slug)
  if (!a) return { title: "Artwork not found", robots: { index: false } }
  const title = a.seo_title ?? a.title
  const description = a.seo_description ?? truncate(`${EDITION_LABELS[a.edition_type]} ${a.mediums[0]?.name.toLowerCase() ?? "artwork"}, ${formatDimensions(a.width_cm, a.height_cm, null, false)}. ${a.description ?? ""}`, 158)
  return {
    title,
    description,
    alternates: { canonical: `/artwork/${a.slug}` },
    openGraph: { type: "website", title, description, images: a.images[0] ? [{ url: a.images[0].url, width: a.images[0].width ?? undefined, height: a.images[0].height ?? undefined, alt: a.title }] : [] },
  }
}

export default function ArtworkPage(props: PageProps<"/artwork/[slug]">) {
  return (
    <Suspense fallback={<ArtworkSkeleton />}>
      <ArtworkContent {...props} />
    </Suspense>
  )
}

function ArtworkSkeleton() {
  return (
    <div className="container-page grid gap-10 pt-8 lg:grid-cols-[1.35fr_1fr]">
      <div className="aspect-[4/3.6] animate-pulse bg-muted" />
      <div className="space-y-4">
        <div className="h-4 w-24 animate-pulse bg-muted" />
        <div className="h-12 w-4/5 animate-pulse bg-muted" />
        <div className="h-5 w-40 animate-pulse bg-muted" />
        <div className="h-12 w-full animate-pulse bg-muted" />
      </div>
    </div>
  )
}

async function ArtworkContent({ params }: PageProps<"/artwork/[slug]">) {
  const { slug } = await params
  const a = await getArtworkBySlug(slug)
  if (!a) notFound()
  const [settings, reviews] = await Promise.all([getSettings(), getApprovedReviews(a.id)])
  const soldOut = a.stock_quantity <= 0
  const effective = a.sale_price_paise ?? a.price_paise

  const facts: [string, React.ReactNode][] = [
    ["Medium", a.mediums.map((m) => m.name).join(", ") || "—"],
    ["Surface / material", a.material ?? "—"],
    ["Size", formatDimensions(a.width_cm, a.height_cm, a.depth_cm)],
    ["Orientation", ORIENTATION_LABELS[a.orientation]],
    ["Year", a.year_created ?? "—"],
    ["Style", a.styles.length ? a.styles.map((s) => <Link key={s.slug} href={`/art?style=${s.slug}`} className="link-underline mr-2">{s.name}</Link>) : "—"],
    ["Subject", a.subjects.length ? a.subjects.map((s) => <Link key={s.slug} href={`/art?subject=${s.slug}`} className="link-underline mr-2">{s.name}</Link>) : "—"],
    ["Edition", a.edition_type === "limited_edition" ? `Limited edition${a.edition_size ? ` of ${a.edition_size}` : ""}${a.edition_number ? ` · No. ${a.edition_number}` : ""}` : EDITION_LABELS[a.edition_type]],
    ["Framing", a.is_framed ? "Framed" : "Unframed"],
    ["Certificate", a.has_certificate ? "Certificate of authenticity included" : "Not included"],
  ]

  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: a.title,
    description: a.description ?? undefined,
    image: a.images.map((i) => i.url),
    sku: a.sku ?? a.id,
    category: a.category?.name,
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/artwork/${a.slug}`,
      priceCurrency: "INR",
      price: (effective / 100).toFixed(2),
      availability: soldOut ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
    },
    ...(a.review_count > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: a.avg_rating, reviewCount: a.review_count } } : {}),
  }

  return (
    <>
      <ViewTracker artworkId={a.id} />
      <JsonLd data={productLd} />
      <div className="container-page pt-6">
        <Breadcrumbs
          siteUrl={siteUrl}
          items={[
            { name: "Art", href: "/art" },
            ...(a.category ? [{ name: a.category.name, href: `/art/${a.category.slug}` }] : []),
            { name: a.title, href: `/artwork/${a.slug}` },
          ]}
        />
      </div>

      <div className="container-page mt-6 grid gap-10 lg:grid-cols-[1.35fr_1fr] xl:gap-16">
        <div className="lg:sticky lg:top-[150px] lg:self-start">
          <ArtworkGallery images={a.images} title={a.title} />
        </div>

        <div>
          <p className="eyebrow">{EDITION_LABELS[a.edition_type]}{a.category ? ` · ${a.category.name}` : ""}</p>
          <h1 className="display-lg mt-3">{a.title}</h1>
          {a.review_count > 0 && (
            <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm text-stone hover:text-ink">
              <StarRating value={Number(a.avg_rating)} /> {Number(a.avg_rating).toFixed(1)} · {a.review_count} review{a.review_count === 1 ? "" : "s"}
            </a>
          )}

          <div className="mt-7 border-t border-hairline pt-6">
            {soldOut ? (
              <div>
                <p className="font-display text-3xl">Sold</p>
                <p className="mt-1 text-sm text-stone">This work has found a home. Explore similar works below or ask us about a commission.</p>
              </div>
            ) : (
              <>
                <Price price={a.price_paise} sale={a.sale_price_paise} size="lg" />
                <p className="mt-1 text-xs text-stone">{settings.tax.prices_include_tax ? `Inclusive of ${settings.tax.label}` : `Plus ${settings.tax.label}`} · Insured shipping {effective >= settings.shipping.free_shipping_threshold_paise ? "free" : "calculated at checkout"}</p>
                <div className="mt-1"><AvailabilityLabel stock={a.stock_quantity} edition={a.edition_type} /></div>
              </>
            )}
          </div>

          <div className="mt-6">
            <PurchasePanel artworkId={a.id} title={a.title} stock={a.stock_quantity} maxPerOrder={a.max_per_order} isOriginal={a.edition_type === "original"} />
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            <InquiryDialog artworkId={a.id} title={a.title} />
            <InquiryDialog title={a.title} type="advisor" />
            <ShareButton title={a.title} url={`/artwork/${a.slug}`} />
          </div>

          {!soldOut && (
            <div className="mt-6">
              <DeliveryEstimate shipsInDays={a.ships_in_days} minDays={settings.shipping.standard_days_min} maxDays={settings.shipping.standard_days_max} />
            </div>
          )}

          <ul className="mt-6 grid grid-cols-2 gap-px border border-hairline bg-hairline text-xs">
            {[
              [Award, "Certificate of authenticity"],
              [ShieldCheck, "Secure payments"],
              [PackageCheck, "Insured, gallery-grade packing"],
              [RotateCcw, `${settings.commerce.return_window_days}-day returns`],
            ].map(([Icon, label]) => {
              const I = Icon as typeof Award
              return (
                <li key={label as string} className="flex items-center gap-2.5 bg-paper px-3.5 py-3">
                  <I className="size-4 shrink-0 text-brass" strokeWidth={1.6} /> {label as string}
                </li>
              )
            })}
          </ul>

          <dl className="mt-8 divide-y divide-hairline border-y border-hairline text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[140px_1fr] gap-4 py-3">
                <dt className="text-stone">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          <Accordion type="multiple" defaultValue={["about"]} className="mt-4">
            <AccordionItem value="about">
              <AccordionTrigger className="text-[15px] font-medium hover:no-underline">About the work</AccordionTrigger>
              <AccordionContent className="text-[15px] leading-7 text-ink/85">{a.description ?? "No description provided."}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="framing">
              <AccordionTrigger className="text-[15px] font-medium hover:no-underline">Framing & hanging</AccordionTrigger>
              <AccordionContent className="text-[15px] leading-7 text-ink/85">
                {a.framing_details ?? (a.is_framed ? "Framed and ready to hang." : "Supplied unframed.")}
                {a.ready_to_hang && " Arrives ready to hang."}
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="coa">
              <AccordionTrigger className="text-[15px] font-medium hover:no-underline">Certificate of authenticity</AccordionTrigger>
              <AccordionContent className="text-[15px] leading-7 text-ink/85">
                {a.authenticity_details ?? "Each work ships with a signed certificate of authenticity."} The certificate records the title, medium, dimensions, year and edition details, and carries a verification code you can quote to our team at any time.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="shipping">
              <AccordionTrigger className="text-[15px] font-medium hover:no-underline">Shipping & returns</AccordionTrigger>
              <AccordionContent className="space-y-3 text-[15px] leading-7 text-ink/85">
                <p>{a.shipping_details ?? "Shipped fully insured in protective packaging."} Dispatched from our studio within {a.ships_in_days} working days.</p>
                <p>Returns are accepted within {settings.commerce.return_window_days} days of delivery. <Link href="/returns-policy" className="link-underline">Read our return policy</Link> · <Link href="/shipping-policy" className="link-underline">Shipping policy</Link></p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>

      <Reviews artwork={a} reviews={reviews} />

      <Suspense>
        <MoreRails artwork={a} />
      </Suspense>
      <ClientArtworkRail mode="recent" title="Recently viewed" excludeId={a.id} />

      {!soldOut && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-hairline bg-paper/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{a.title}</p>
            <Price price={a.price_paise} sale={a.sale_price_paise} size="sm" />
          </div>
          <div className="w-40"><AddToCartButton artworkId={a.id} size="default" label="Add to cart" /></div>
        </div>
      )}
    </>
  )
}

function Reviews({ artwork: a, reviews }: { artwork: ArtworkDetail; reviews: Awaited<ReturnType<typeof getApprovedReviews>> }) {
  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, n: reviews.filter((r) => r.rating === s).length }))
  return (
    <section id="reviews" className="container-page mt-20 scroll-mt-40 border-t border-hairline pt-14">
      <div className="grid gap-10 lg:grid-cols-[300px_1fr]">
        <div>
          <h2 className="display-md">Reviews</h2>
          {reviews.length > 0 ? (
            <>
              <div className="mt-4 flex items-center gap-3">
                <span className="font-display text-5xl">{Number(a.avg_rating).toFixed(1)}</span>
                <div>
                  <StarRating value={Number(a.avg_rating)} />
                  <p className="mt-1 text-xs text-stone">{a.review_count} verified review{a.review_count === 1 ? "" : "s"}</p>
                </div>
              </div>
              <ul className="mt-5 space-y-1.5">
                {dist.map(({ s, n }) => (
                  <li key={s} className="flex items-center gap-3 text-xs text-stone">
                    <span className="w-3">{s}</span>
                    <span className="h-1.5 flex-1 bg-muted"><span className="block h-full bg-ink" style={{ width: `${reviews.length ? (n / reviews.length) * 100 : 0}%` }} /></span>
                    <span className="w-5 text-right tabular-nums">{n}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-3 text-sm text-stone">No reviews yet.</p>
          )}
          <p className="mt-6 text-sm text-stone">Bought this work? <Link href={`/account/reviews?artwork=${a.id}`} className="link-underline text-ink">Write a review</Link></p>
        </div>
        <div className="divide-y divide-hairline">
          {reviews.length === 0 && <p className="py-4 text-stone">Collectors who purchase this work can share their thoughts here.</p>}
          {reviews.map((r) => (
            <article key={r.id} className="py-6 first:pt-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <StarRating value={r.rating} size={13} />
                {r.title && <h3 className="font-medium">{r.title}</h3>}
              </div>
              <p className="mt-2 text-[15px] leading-7 text-ink/85">{r.body}</p>
              {r.image_urls.length > 0 && (
                <div className="mt-3 flex gap-2">
                  {r.image_urls.slice(0, 4).map((u) => (
                    <span key={u} className="relative size-20 overflow-hidden bg-wall"><Image src={u} alt="Photo from the reviewer" fill sizes="80px" className="object-cover" /></span>
                  ))}
                </div>
              )}
              <p className="mt-3 text-xs text-stone">
                {r.author} · {formatDate(r.created_at)}
                {r.is_verified_purchase && <span className="ml-2 inline-flex items-center gap-1 text-success"><ShieldCheck className="size-3.5" /> Verified purchase</span>}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

async function MoreRails({ artwork: a }: { artwork: ArtworkDetail }) {
  const similar = await getSimilarArtworks({ id: a.id, category: a.category, styles: a.styles, subjects: a.subjects })
  return <ArtworkRail title="You may also like" subtitle="Chosen for their style and subject" items={similar} />
}
