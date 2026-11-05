"use client"

import { useState, useTransition } from "react"
import { Loader2, Tag, X } from "lucide-react"
import { toast } from "sonner"
import { applyCoupon, removeCoupon } from "@/server/actions/cart"

export function CouponForm({ applied, error }: { applied: string | null; error: string | null }) {
  const [code, setCode] = useState("")
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)

  if (applied) {
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between border border-dashed border-ink/30 bg-white px-3 py-2.5 text-sm">
          <span className="inline-flex items-center gap-2"><Tag className="size-4" /> <strong className="font-medium">{applied}</strong> {error ? "not applied" : "applied"}</span>
          <button onClick={() => start(async () => { await removeCoupon() })} disabled={pending} className="text-stone hover:text-ink" aria-label="Remove coupon">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
          </button>
        </div>
        {error && <p className="text-xs text-vermilion" role="alert">{error}</p>}
      </div>
    )
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        setMsg(null)
        start(async () => {
          const res = await applyCoupon(code)
          if (!res.ok) setMsg(res.error)
          else toast.success(res.message)
        })
      }}
      className="space-y-1"
    >
      <div className="flex gap-2">
        <label htmlFor="coupon" className="sr-only">Coupon code</label>
        <input id="coupon" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" className="h-10 min-w-0 flex-1 border border-hairline bg-white px-3 text-sm uppercase outline-none focus:border-ink" />
        <button type="submit" disabled={pending || code.length < 3} className="h-10 border border-ink px-4 text-xs font-medium disabled:opacity-40">
          {pending ? <Loader2 className="size-4 animate-spin" /> : "Apply"}
        </button>
      </div>
      {msg && <p className="text-xs text-vermilion" role="alert">{msg}</p>}
    </form>
  )
}
