import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Lock, ShoppingBag } from "lucide-react"
import { getCartId, loadCartLines, quoteCart } from "@/server/services/cart"
import { CartLines } from "@/components/cart/cart-lines"
import { CouponForm } from "@/components/cart/coupon-form"
import { OrderSummaryLines } from "@/components/cart/order-summary"
import { EmptyState } from "@/components/common/empty-state"
import { Button } from "@/components/ui/button"
import { formatPrice } from "@/lib/format"

export const metadata: Metadata = { title: "Your cart", robots: { index: false } }

export default function CartPage() {
  return (
    <div className="container-page pt-10 pb-16">
      <h1 className="display-lg">Your cart</h1>
      <Suspense fallback={<div className="mt-10 h-64 animate-pulse bg-muted" />}>
        <CartContent />
      </Suspense>
    </div>
  )
}

async function CartContent() {
  const { lines, couponCode } = await loadCartLines(await getCartId(false))
  if (lines.length === 0) {
    return <EmptyState icon={ShoppingBag} title="Your cart is empty" description="Works you add will appear here. Originals are one of a kind — add them soon." action={{ label: "Discover artworks", href: "/art" }} />
  }
  const { quote, settings } = await quoteCart(lines, { couponCode })
  const blocked = lines.some((l) => !l.available)
  const threshold = settings.shipping.free_shipping_threshold_paise
  const progress = threshold > 0 ? Math.min(100, ((quote.subtotalPaise - quote.discountPaise) / threshold) * 100) : 100

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
      <div>
        <CartLines lines={lines} />
        <Link href="/art" className="mt-6 inline-block text-sm link-underline">Continue browsing</Link>
      </div>
      <aside className="h-fit border border-hairline bg-white p-6 lg:sticky lg:top-[150px]">
        <h2 className="font-display text-2xl">Order summary</h2>
        {threshold > 0 && (
          <div className="mt-4">
            <p className="text-xs text-stone">
              {quote.freeShippingRemainingPaise > 0 ? <>Add {formatPrice(quote.freeShippingRemainingPaise)} more for free insured shipping</> : "You've unlocked free insured shipping"}
            </p>
            <div className="mt-2 h-1 bg-muted"><div className="h-full bg-ink transition-all" style={{ width: `${progress}%` }} /></div>
          </div>
        )}
        <div className="mt-5"><CouponForm applied={couponCode} error={quote.couponError} /></div>
        <div className="mt-5"><OrderSummaryLines quote={quote} shippingKnown={false} /></div>
        <p className="mt-3 text-xs text-stone">*Shipping and tax are confirmed at checkout for your delivery address.</p>
        {blocked && <p className="mt-4 text-sm text-vermilion">Remove sold items to continue.</p>}
        <Button asChild size="lg" className="mt-5 w-full" disabled={blocked}>
          {blocked ? <span aria-disabled>Checkout</span> : <Link href="/checkout"><Lock className="size-4" /> Secure checkout</Link>}
        </Button>
        <p className="mt-4 text-center text-xs text-stone">UPI · Cards · Net banking · Wallets{settings.commerce.cod_enabled ? " · Cash on delivery" : ""}</p>
      </aside>
    </div>
  )
}
