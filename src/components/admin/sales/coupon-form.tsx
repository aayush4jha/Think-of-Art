"use client"

import { useRouter } from "next/navigation"
import { useActionState, useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Field } from "@/components/forms/field"
import type { ActionResult } from "@/lib/action-result"

type Coupon = {
  id: string; code: string; description: string | null; discount_type: "percentage" | "fixed"; discount_value: number; max_discount_paise: number | null; min_cart_paise: number
  first_order_only: boolean; category_id: string | null; starts_at: string | null; expires_at: string | null; usage_limit: number | null; per_user_limit: number | null; is_active: boolean
}

/** ISO → value for <input type="datetime-local"> in IST. */
function toLocal(iso: string | null) {
  if (!iso) return ""
  const d = new Date(new Date(iso).getTime() + 5.5 * 3600_000)
  return d.toISOString().slice(0, 16)
}

export function CouponForm({ action, coupon, categories }: {
  action: (prev: ActionResult<{ id: string }> | null, fd: FormData) => Promise<ActionResult<{ id: string }>>
  coupon?: Coupon | null
  categories: { id: string; name: string }[]
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(action, null)
  const [type, setType] = useState<"percentage" | "fixed">(coupon?.discount_type ?? "percentage")
  useEffect(() => {
    if (!state) return
    if (state.ok) {
      toast.success(state.message)
      router.push(`/admin/coupons/${state.data.id}`)
      router.refresh()
    } else toast.error(state.error)
  }, [state, router])
  const e = state && !state.ok ? state.fieldErrors ?? {} : {}
  const value = coupon ? (coupon.discount_type === "fixed" ? coupon.discount_value / 100 : coupon.discount_value) : ""

  return (
    <form action={formAction} className="max-w-3xl space-y-6 border border-hairline bg-white p-6" noValidate>
      <input type="hidden" name="id" value={coupon?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="c-code" label="Code" required error={e.code} hint="Customers type this at checkout"><Input id="c-code" name="code" defaultValue={coupon?.code ?? ""} className="uppercase" maxLength={32} /></Field>
        <Field id="c-desc" label="Description" hint="Internal / shown in coupon lists"><Input id="c-desc" name="description" defaultValue={coupon?.description ?? ""} maxLength={200} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="c-type" label="Type">
          <select id="c-type" name="discountType" value={type} onChange={(ev) => setType(ev.target.value as "percentage" | "fixed")} className="h-11 w-full border border-input bg-white px-3 text-sm">
            <option value="percentage">Percentage off</option>
            <option value="fixed">Fixed amount off</option>
          </select>
        </Field>
        <Field id="c-value" label={type === "percentage" ? "Percent (1–100)" : "Amount (₹)"} required error={e.discountValue}><Input id="c-value" name="discountValue" inputMode="decimal" defaultValue={value} /></Field>
        {type === "percentage" && <Field id="c-max" label="Max discount (₹)" hint="Optional cap" error={e.maxDiscountRupees}><Input id="c-max" name="maxDiscountRupees" inputMode="decimal" defaultValue={coupon?.max_discount_paise ? coupon.max_discount_paise / 100 : ""} /></Field>}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="c-min" label="Minimum cart (₹)" error={e.minCartRupees}><Input id="c-min" name="minCartRupees" inputMode="decimal" defaultValue={coupon?.min_cart_paise ? coupon.min_cart_paise / 100 : ""} /></Field>
        <Field id="c-limit" label="Total uses" hint="Empty = unlimited" error={e.usageLimit}><Input id="c-limit" name="usageLimit" inputMode="numeric" defaultValue={coupon?.usage_limit ?? ""} /></Field>
        <Field id="c-peruser" label="Uses per customer" hint="Empty = unlimited" error={e.perUserLimit}><Input id="c-peruser" name="perUserLimit" inputMode="numeric" defaultValue={coupon?.per_user_limit ?? ""} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="c-cat" label="Only for category" hint="Discount applies to matching items only">
          <select id="c-cat" name="categoryId" defaultValue={coupon?.category_id ?? ""} className="h-11 w-full border border-input bg-white px-3 text-sm">
            <option value="">Any category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="c-start" label="Starts (IST)" hint="Empty = immediately" error={e.startsAt}><Input id="c-start" name="startsAt" type="datetime-local" defaultValue={toLocal(coupon?.starts_at ?? null)} /></Field>
        <Field id="c-end" label="Expires (IST)" hint="Empty = never" error={e.expiresAt}><Input id="c-end" name="expiresAt" type="datetime-local" defaultValue={toLocal(coupon?.expires_at ?? null)} /></Field>
      </div>
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2"><Checkbox name="firstOrderOnly" defaultChecked={coupon?.first_order_only ?? false} /> First order only</label>
        <label className="flex items-center gap-2"><Checkbox name="isActive" defaultChecked={coupon?.is_active ?? true} /> Active</label>
      </div>
      <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save coupon</Button>
    </form>
  )
}
