import Link from "next/link"
import { cacheLife } from "next/cache"
import { getNavigation } from "@/server/queries/catalog"
import { getSettings } from "@/server/settings"
import { Wordmark } from "@/components/brand/logo"
import { NewsletterForm } from "@/components/forms/newsletter-form"

export async function SiteFooter() {
  "use cache"
  cacheLife("hours")
  const [nav, settings] = await Promise.all([getNavigation(), getSettings()])
  const { general, social } = settings
  const socials = Object.entries(social).filter(([, v]) => v)
  const columns: { title: string; links: [string, string][] }[] = [
    { title: "Shop", links: [["All artworks", "/art"], ...nav.navCategories.slice(0, 7).map((c) => [c.name, `/art/${c.slug}`] as [string, string]), ["Collections", "/collections"]] },
    { title: "For collectors", links: [["Art advisory", "/advisory"], ["Track your order", "/track-order"], ["Shipping policy", "/shipping-policy"], ["Returns & refunds", "/returns-policy"], ["Help & FAQ", "/faq"], ["Journal", "/blog"]] },
    { title: "Company", links: [["About us", "/about"], ["Contact", "/contact"], ["Privacy policy", "/privacy-policy"], ["Terms & conditions", "/terms-and-conditions"]] },
  ]
  return (
    <footer className="mt-24 border-t border-hairline bg-wall/60">
      <div className="container-page grid gap-12 py-16 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Wordmark name={general.site_name} className="text-3xl" />
          <p className="mt-4 max-w-sm text-sm leading-6 text-stone">{general.tagline}. Every original ships insured, with a certificate of authenticity.</p>
          <div className="mt-8 max-w-sm">
            <p className="eyebrow mb-2">The collector’s letter</p>
            <NewsletterForm source="footer" />
          </div>
          {socials.length > 0 && (
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {socials.map(([k, href]) => (
                <li key={k}><a href={href} target="_blank" rel="noopener noreferrer" className="capitalize text-stone hover:text-ink">{k}</a></li>
              ))}
            </ul>
          )}
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
          {columns.map((col) => (
            <div key={col.title}>
              <p className="eyebrow mb-4">{col.title}</p>
              <ul className="space-y-2.5">
                {col.links.map(([label, href]) => (
                  <li key={href + label}><Link href={href} className="text-sm text-ink/75 hover:text-ink">{label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-hairline">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-stone sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {general.legal_name || general.site_name}. All rights reserved.{general.gstin && ` · GSTIN ${general.gstin}`}</p>
          <p>Secure payments: UPI · Cards · Net banking · Wallets · Cash on delivery</p>
        </div>
      </div>
    </footer>
  )
}
