import type { Metadata } from "next"
import Link from "next/link"
import { Mail, MessageCircle, Phone } from "lucide-react"
import { getSettings } from "@/server/settings"
import { ContactForm } from "@/components/forms/contact-form"

export const metadata: Metadata = { title: "Contact us", description: "Questions about an artwork, an order or selling your art? Our team replies within one working day.", alternates: { canonical: "/contact" } }

export default async function ContactPage() {
  const { general } = await getSettings()
  const wa = general.whatsapp_number.replace(/\D/g, "")
  return (
    <div className="container-page grid gap-12 pt-12 pb-16 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <h1 className="display-lg">Contact us</h1>
        <p className="mt-4 max-w-md text-stone">Ask about an artwork, an order, framing or a commission. We reply within one working day.</p>
        <ul className="mt-10 space-y-5 text-sm">
          <li className="flex gap-3"><Mail className="size-4 text-stone" /><a href={`mailto:${general.support_email}`} className="link-underline">{general.support_email}</a></li>
          {general.support_phone && <li className="flex gap-3"><Phone className="size-4 text-stone" /><a href={`tel:${general.support_phone.replace(/\s/g, "")}`}>{general.support_phone}</a></li>}
          {wa && <li className="flex gap-3"><MessageCircle className="size-4 text-stone" /><a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="link-underline">Chat on WhatsApp</a></li>}
          {general.address && <li className="text-stone whitespace-pre-line">{general.address}</li>}
        </ul>
        <div className="mt-10 border-t border-hairline pt-6 text-sm text-stone">
          Looking for help choosing? <Link href="/advisory" className="link-underline text-ink">Request free art advisory</Link><br />
          Tracking an order? <Link href="/track-order" className="link-underline text-ink">Track it here</Link>
        </div>
      </div>
      <div className="border border-hairline bg-white p-6 sm:p-10"><ContactForm /></div>
    </div>
  )
}
