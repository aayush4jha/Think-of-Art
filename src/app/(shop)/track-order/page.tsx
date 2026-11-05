import type { Metadata } from "next"
import Link from "next/link"
import { TrackOrderForm } from "@/components/forms/track-order-form"

export const metadata: Metadata = { title: "Track your order", alternates: { canonical: "/track-order" } }

export default function TrackOrderPage() {
  return (
    <div className="container-page max-w-md pt-16 pb-20">
      <h1 className="display-lg">Track your order</h1>
      <p className="mt-3 text-sm text-stone">Enter your order number from the confirmation email. Signed in? See all orders in <Link href="/account/orders" className="link-underline text-ink">your account</Link>.</p>
      <div className="mt-8"><TrackOrderForm /></div>
    </div>
  )
}
