"use client"

import { useEffect, useState, useTransition } from "react"
import { Check, Link2, Loader2, Minus, Plus, Share2, Truck } from "lucide-react"
import { toast } from "sonner"
import { AddToCartButton } from "./add-to-cart-button"
import { WishlistButton } from "./wishlist-button"
import { checkPincode } from "@/server/actions/shipping"
import { cn } from "@/lib/utils"

export function PurchasePanel({ artworkId, title, stock, maxPerOrder, isOriginal }: { artworkId: string; title: string; stock: number; maxPerOrder: number; isOriginal: boolean }) {
  const [qty, setQty] = useState(1)
  const soldOut = stock <= 0
  const max = Math.max(1, Math.min(stock, maxPerOrder))
  return (
    <div className="space-y-3">
      {!isOriginal && !soldOut && max > 1 && (
        <div className="flex items-center gap-4">
          <span className="text-sm text-stone">Quantity</span>
          <div className="flex items-center border border-hairline bg-white">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} className="grid size-10 place-items-center disabled:opacity-30" aria-label="Decrease quantity"><Minus className="size-4" /></button>
            <span className="w-10 text-center text-sm tabular-nums" aria-live="polite">{qty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(max, q + 1))} disabled={qty >= max} className="grid size-10 place-items-center disabled:opacity-30" aria-label="Increase quantity"><Plus className="size-4" /></button>
          </div>
        </div>
      )}
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <AddToCartButton artworkId={artworkId} quantity={qty} soldOut={soldOut} />
        <WishlistButton artworkId={artworkId} title={title} variant="full" />
      </div>
      {!soldOut && <AddToCartButton artworkId={artworkId} quantity={qty} buyNow variant="outline" />}
    </div>
  )
}

export function ShareButton({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false)
  const onClick = async () => {
    const full = new URL(url, window.location.origin).toString()
    if (navigator.share) {
      try {
        await navigator.share({ title, url: full })
        return
      } catch {
        // cancelled — fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(full)
      setCopied(true)
      toast.success("Link copied")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Could not copy the link")
    }
  }
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-2 text-sm text-ink/80 hover:text-ink">
      {copied ? <Check className="size-4" /> : typeof navigator !== "undefined" && "share" in navigator ? <Share2 className="size-4" /> : <Link2 className="size-4" />}
      Share
    </button>
  )
}

export function DeliveryEstimate({ shipsInDays, minDays, maxDays }: { shipsInDays: number; minDays: number; maxDays: number }) {
  const [pin, setPin] = useState("")
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null)
  // Dates depend on the visitor's clock, so they are computed after mount (keeps the page prerenderable)
  const [now, setNow] = useState<number | null>(null)
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read the visitor's clock once after hydration
  useEffect(() => setNow(Date.now()), [])
  const fmt = (d: number) => {
    if (now == null) return `${d} days`
    const date = new Date(now)
    date.setDate(date.getDate() + d)
    return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })
  }
  return (
    <div className="border border-hairline bg-white p-4">
      <p className="flex items-center gap-2 text-sm">
        <Truck className="size-4 text-stone" />
        <span>
          Ships in {shipsInDays} {shipsInDays === 1 ? "day" : "days"} · {now == null ? <>Delivered in <strong className="font-medium">{shipsInDays + minDays}–{shipsInDays + maxDays} days</strong></> : <>Delivery by <strong className="font-medium">{fmt(shipsInDays + minDays)} – {fmt(shipsInDays + maxDays)}</strong></>}
        </span>
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          start(async () => {
            const res = await checkPincode(pin, shipsInDays)
            if (!res.ok) return setResult({ text: res.error, ok: false })
            const r = res.data
            setResult(
              r.serviceable
                ? { ok: true, text: `Delivers to ${pin} by ${fmt(r.minDays)} – ${fmt(r.maxDays)}${r.cod ? " · Cash on delivery available" : ""}` }
                : { ok: false, text: `Sorry, we can't deliver to ${pin} yet. Contact us for alternatives.` }
            )
          })
        }}
      >
        <label htmlFor="pin" className="sr-only">PIN code</label>
        <input id="pin" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="Enter PIN code" className="h-9 min-w-0 flex-1 border border-hairline px-3 text-sm outline-none focus:border-ink" />
        <button type="submit" disabled={pending || pin.length !== 6} className="h-9 border border-ink px-4 text-xs font-medium disabled:opacity-40">
          {pending ? <Loader2 className="size-4 animate-spin" /> : "Check"}
        </button>
      </form>
      {result && <p className={cn("mt-2 text-xs", result.ok ? "text-success" : "text-vermilion")} role="status">{result.text}</p>}
    </div>
  )
}
