import type { Metadata, Viewport } from "next"
import { Cormorant_Garamond, Hanken_Grotesk } from "next/font/google"
import Script from "next/script"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ViewerProvider } from "@/components/providers/viewer-provider"
import { getSettings } from "@/server/settings"
import { siteUrl } from "@/server/env"
import "./globals.css"

const display = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
})

const sans = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
  display: "swap",
})

export async function generateMetadata(): Promise<Metadata> {
  const { seo, general } = await getSettings()
  return {
    metadataBase: new URL(siteUrl),
    title: { default: seo.default_title, template: seo.title_template },
    description: seo.default_description,
    applicationName: general.site_name,
    openGraph: {
      type: "website",
      siteName: general.site_name,
      locale: "en_IN",
      title: seo.default_title,
      description: seo.default_description,
      ...(seo.og_image_url ? { images: [{ url: seo.og_image_url }] } : {}),
    },
    twitter: { card: "summary_large_image" },
    alternates: { canonical: "/" },
    formatDetection: { telephone: false },
  }
}

export const viewport: Viewport = {
  themeColor: "#fbfaf7",
  width: "device-width",
  initialScale: 1,
}

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <ViewerProvider>
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        </ViewerProvider>
        <Toaster position="bottom-center" toastOptions={{ classNames: { toast: "rounded-[2px] border-hairline" } }} />
        {GA_ID && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
            <Script id="ga" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA_ID}',{anonymize_ip:true});`}
            </Script>
          </>
        )}
      </body>
    </html>
  )
}
