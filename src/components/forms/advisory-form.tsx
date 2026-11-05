"use client"

import { useActionState, useState } from "react"
import { Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, FormMessage } from "@/components/forms/field"
import { submitAdvisoryRequest } from "@/server/actions/advisory"
import { INTERIOR_STYLES, ROOM_TYPES } from "@/lib/constants"
import { cn } from "@/lib/utils"

function Chips({ name, options }: { name: string; options: { value: string; label: string; hex?: string | null }[] }) {
  const [sel, setSel] = useState<string[]>([])
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = sel.includes(o.value)
        return (
          <label key={o.value} className={cn("inline-flex h-9 cursor-pointer items-center gap-2 border px-3 text-sm", on ? "border-ink bg-ink text-paper" : "border-hairline bg-white hover:border-ink")}>
            <input type="checkbox" name={name} value={o.value} checked={on} onChange={() => setSel((s) => (on ? s.filter((x) => x !== o.value) : [...s, o.value]))} className="sr-only" />
            {o.hex && <span className="size-3 rounded-full border border-black/10" style={{ background: o.hex }} />}
            {on && <Check className="size-3.5" />} {o.label}
          </label>
        )
      })}
    </div>
  )
}

export function AdvisoryForm({ styles, colors, mediums, prefill }: { styles: { slug: string; name: string }[]; colors: { slug: string; name: string; hex_color: string | null }[]; mediums: { slug: string; name: string }[]; prefill: { name: string; email: string } }) {
  const [state, action, pending] = useActionState(submitAdvisoryRequest, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  if (state?.ok) return <div className="py-10 text-center"><Check className="mx-auto size-10" strokeWidth={1.3} /><p className="mt-4 font-display text-3xl">Request received</p><p className="mt-2 text-stone">{state.message}</p></div>
  return (
    <form action={action} className="space-y-8" noValidate>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="eyebrow mb-4">About you</legend>
        <Field id="ad-name" label="Name" required error={fe?.name}><Input id="ad-name" name="name" defaultValue={prefill.name} autoComplete="name" /></Field>
        <Field id="ad-email" label="Email" required error={fe?.email}><Input id="ad-email" name="email" type="email" defaultValue={prefill.email} autoComplete="email" /></Field>
        <Field id="ad-phone" label="Mobile" error={fe?.phone}><Input id="ad-phone" name="phone" type="tel" autoComplete="tel" /></Field>
      </fieldset>
      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="eyebrow mb-4">Your space</legend>
        <Field id="ad-room" label="Room" required error={fe?.roomType}>
          <select id="ad-room" name="roomType" className="h-11 w-full border border-input bg-white px-3 text-sm" defaultValue=""><option value="" disabled>Select</option>{ROOM_TYPES.map((r) => <option key={r}>{r}</option>)}</select>
        </Field>
        <Field id="ad-w" label="Wall width (cm)" error={fe?.wallWidthCm}><Input id="ad-w" name="wallWidthCm" inputMode="numeric" /></Field>
        <Field id="ad-h" label="Wall height (cm)" error={fe?.wallHeightCm}><Input id="ad-h" name="wallHeightCm" inputMode="numeric" /></Field>
        <Field id="ad-interior" label="Interior style" className="sm:col-span-3">
          <select id="ad-interior" name="interiorStyle" className="h-11 w-full border border-input bg-white px-3 text-sm" defaultValue=""><option value="">Not sure</option>{INTERIOR_STYLES.map((r) => <option key={r}>{r}</option>)}</select>
        </Field>
      </fieldset>
      <fieldset className="space-y-5">
        <legend className="eyebrow mb-4">Your taste</legend>
        <div><p className="mb-2 text-[13px] font-medium">Styles you love</p><Chips name="styles" options={styles.map((s) => ({ value: s.name, label: s.name }))} /></div>
        <div><p className="mb-2 text-[13px] font-medium">Colours</p><Chips name="colors" options={colors.map((c) => ({ value: c.name, label: c.name, hex: c.hex_color }))} /></div>
        <div><p className="mb-2 text-[13px] font-medium">Mediums</p><Chips name="mediums" options={mediums.slice(0, 12).map((m) => ({ value: m.name, label: m.name }))} /></div>
      </fieldset>
      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="eyebrow mb-4">Budget (₹)</legend>
        <Field id="ad-bmin" label="From" error={fe?.budgetMin}><Input id="ad-bmin" name="budgetMin" inputMode="numeric" placeholder="10,000" /></Field>
        <Field id="ad-bmax" label="Up to" error={fe?.budgetMax}><Input id="ad-bmax" name="budgetMax" inputMode="numeric" placeholder="1,00,000" /></Field>
      </fieldset>
      <Field id="ad-images" label="Photos of your wall or room" hint="Optional · up to 5 images · only our advisors can see them">
        <input id="ad-images" name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple className="block w-full text-sm file:mr-4 file:border file:border-ink file:bg-white file:px-4 file:py-2 file:text-sm" />
      </Field>
      <Field id="ad-req" label="Anything else?" error={fe?.requirements}><Textarea id="ad-req" name="requirements" rows={4} placeholder="Light conditions, existing furniture, a gift, a deadline…" /></Field>
      {state && !state.ok && <FormMessage state={state} />}
      <Button type="submit" size="lg" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Request my shortlist</Button>
    </form>
  )
}
