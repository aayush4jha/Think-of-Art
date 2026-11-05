import type { Settings } from "@/lib/settings-schema"

/** Structured data. JSON is escaped so content can never break out of the script tag. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
}

export function organizationJsonLd(s: Settings, siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: s.general.legal_name || s.general.site_name,
    url: siteUrl,
    ...(s.general.logo_url ? { logo: s.general.logo_url } : {}),
    email: s.general.support_email,
    sameAs: Object.values(s.social).filter(Boolean),
  }
}

export function websiteJsonLd(s: Settings, siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: s.general.site_name,
    url: siteUrl,
    potentialAction: { "@type": "SearchAction", target: `${siteUrl}/search?q={search_term_string}`, "query-input": "required name=search_term_string" },
  }
}

export function breadcrumbJsonLd(siteUrl: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${siteUrl}${it.path}` })),
  }
}
