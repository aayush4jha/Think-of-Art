import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { getViewer } from "@/server/auth"
import { integrations } from "@/server/env"
import { getCartId, loadCartLines, quoteCart } from "@/server/services/cart"
import { newIdempotencyKey } from "@/server/services/orders"
import { track } from "@/server/services/analytics"
import { CheckoutForm } from "@/components/checkout/checkout-form"

export const metadata: Metadata = { title: "Checkout", robots: { index: false } }

export default function CheckoutPage() {
  return (
    <div className="container-page pt-10 pb-16">
      <h1 className="display-lg">Checkout</h1>
      <Suspense fallback={<div className="mt-8 h-96 animate-pulse bg-muted" />}>
        <CheckoutContent />
      </Suspense>
    </div>
  )
}

async function CheckoutContent() {
  const { lines, couponCode } = await loadCartLines(await getCartId(false))
  if (lines.length === 0) redirect("/cart")
  if (lines.some((l) => !l.available)) redirect("/cart")
  const viewer = await getViewer()
  const { quote, settings } = await quoteCart(lines, { couponCode })
  if (!viewer && !settings.commerce.guest_checkout_enabled) redirect("/login?next=/checkout")

  let saved: Awaited<ReturnType<typeof loadAddresses>> = []
  if (viewer) saved = await loadAddresses(viewer.id)
  await track("begin_checkout", { userId: viewer?.id })

  return (
    <div className="mt-8">
      <CheckoutForm
        initialQuote={quote}
        lines={lines.map((l) => ({ itemId: l.itemId, title: l.title, imageUrl: l.imageUrl, quantity: l.quantity, unitPricePaise: l.unitPricePaise }))}
        prefill={{ email: viewer?.email ?? "", fullName: viewer?.profile?.full_name ?? "", phone: viewer?.profile?.phone ?? "" }}
        savedAddresses={saved}
        signedIn={Boolean(viewer)}
        methods={{
          razorpay: integrations.razorpay && settings.commerce.razorpay_enabled,
          test: integrations.testPayments && !integrations.razorpay,
          cod: settings.commerce.cod_enabled,
          express: settings.shipping.express_enabled,
        }}
        delivery={{
          standard: [settings.shipping.standard_days_min, settings.shipping.standard_days_max],
          express: [settings.shipping.express_days_min, settings.shipping.express_days_max],
          standardFee: settings.shipping.standard_fee_paise,
          expressFee: settings.shipping.express_fee_paise,
        }}
        siteName={settings.general.site_name}
        idempotencyKey={newIdempotencyKey()}
      />
    </div>
  )
}

async function loadAddresses(userId: string) {
  const supabase = await createClient()
  const { data } = await supabase.from("addresses").select("id, label, full_name, phone, line1, line2, landmark, city, state, postal_code, is_default").eq("user_id", userId).order("is_default", { ascending: false })
  return data ?? []
}
