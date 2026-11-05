import Link from "next/link"
import { JsonLd, breadcrumbJsonLd } from "./json-ld"

export function Breadcrumbs({ items, siteUrl }: { items: { name: string; href: string }[]; siteUrl: string }) {
  const all = [{ name: "Home", href: "/" }, ...items]
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-xs text-stone">
        <ol className="flex flex-wrap items-center gap-1.5">
          {all.map((it, i) => (
            <li key={it.href} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden>/</span>}
              {i === all.length - 1 ? <span aria-current="page" className="text-ink/80">{it.name}</span> : <Link href={it.href} className="hover:text-ink">{it.name}</Link>}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd data={breadcrumbJsonLd(siteUrl, all.map((i) => ({ name: i.name, path: i.href })))} />
    </>
  )
}
