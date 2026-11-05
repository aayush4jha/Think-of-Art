import type { MetadataRoute } from "next"
import { siteUrl } from "@/server/env"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/cart", "/checkout", "/orders/", "/invoices/", "/api/", "/wishlist", "/search"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  }
}
