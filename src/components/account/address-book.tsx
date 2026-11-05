"use client"

import { useState, useTransition } from "react"
import { Loader2, MapPin, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Field } from "@/components/forms/field"
import { EmptyState } from "@/components/common/empty-state"
import { deleteAddress, saveAddress, setDefaultAddress } from "@/server/actions/account"
import { INDIAN_STATES } from "@/lib/india"

type Address = { id: string; label: string | null; full_name: string; phone: string; line1: string; line2: string | null; landmark: string | null; city: string; state: string; postal_code: string; is_default: boolean }
const blank = { id: undefined as string | undefined, label: "", fullName: "", phone: "", line1: "", line2: "", landmark: "", city: "", state: "", postalCode: "", isDefault: false }

export function AddressBook({ addresses }: { addresses: Address[] }) {
  const [editing, setEditing] = useState<typeof blank | null>(null)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [pending, start] = useTransition()

  const open = (a?: Address) => {
    setErrors({})
    setEditing(a ? { id: a.id, label: a.label ?? "", fullName: a.full_name, phone: a.phone, line1: a.line1, line2: a.line2 ?? "", landmark: a.landmark ?? "", city: a.city, state: a.state, postalCode: a.postal_code, isDefault: a.is_default } : { ...blank })
  }
  const f = (k: keyof typeof blank) => ({ id: `ad-${k}`, value: String(editing?.[k] ?? ""), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setEditing((s) => s && { ...s, [k]: e.target.value }), "aria-invalid": errors[k] ? true : undefined })

  return (
    <div>
      <div className="flex items-end justify-between">
        <h1 className="display-md">Addresses</h1>
        <Button onClick={() => open()}><Plus /> Add address</Button>
      </div>
      {addresses.length === 0 ? (
        <EmptyState icon={MapPin} title="No saved addresses" description="Save addresses for a faster checkout." />
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="border border-hairline bg-white p-5 text-sm">
              <p className="font-medium">{a.label ?? "Address"} {a.is_default && <span className="ml-1 bg-ink px-1.5 py-0.5 text-[10px] text-paper">DEFAULT</span>}</p>
              <p className="mt-2 leading-relaxed text-stone">{a.full_name} · {a.phone}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ""}{a.landmark ? ` (${a.landmark})` : ""}<br />{a.city}, {a.state} {a.postal_code}</p>
              <div className="mt-4 flex gap-4 text-xs">
                <button onClick={() => open(a)} className="inline-flex items-center gap-1 hover:underline"><Pencil className="size-3.5" /> Edit</button>
                {!a.is_default && <button onClick={() => start(async () => { await setDefaultAddress(a.id) })} className="hover:underline">Make default</button>}
                <button onClick={() => start(async () => { const r = await deleteAddress(a.id); if (r.ok) toast.success(r.message) })} className="inline-flex items-center gap-1 text-destructive hover:underline"><Trash2 className="size-3.5" /> Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[2px] sm:max-w-xl">
          <DialogHeader><DialogTitle className="font-display text-2xl font-medium">{editing?.id ? "Edit address" : "New address"}</DialogTitle></DialogHeader>
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              start(async () => {
                const res = await saveAddress({ ...editing, label: editing?.label || undefined, line2: editing?.line2 || undefined, landmark: editing?.landmark || undefined })
                if (!res.ok) {
                  setErrors(res.fieldErrors ?? {})
                  toast.error(res.error)
                  return
                }
                toast.success(res.message)
                setEditing(null)
              })
            }}
          >
            <Field id="ad-label" label="Label" hint="Home, Office…"><Input {...f("label")} /></Field>
            <Field id="ad-fullName" label="Full name" required error={errors.fullName}><Input {...f("fullName")} /></Field>
            <Field id="ad-phone" label="Mobile" required error={errors.phone}><Input {...f("phone")} type="tel" /></Field>
            <Field id="ad-postalCode" label="PIN code" required error={errors.postalCode}><Input {...f("postalCode")} inputMode="numeric" maxLength={6} /></Field>
            <Field id="ad-line1" label="House / flat, street" required error={errors.line1} className="sm:col-span-2"><Input {...f("line1")} /></Field>
            <Field id="ad-line2" label="Area / locality"><Input {...f("line2")} /></Field>
            <Field id="ad-landmark" label="Landmark"><Input {...f("landmark")} /></Field>
            <Field id="ad-city" label="City" required error={errors.city}><Input {...f("city")} /></Field>
            <Field id="ad-state" label="State" required error={errors.state}>
              <select {...f("state")} className="h-11 w-full border border-input bg-white px-3 text-sm"><option value="">Select</option>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</select>
            </Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox checked={editing?.isDefault} onCheckedChange={(c) => setEditing((s) => s && { ...s, isDefault: c === true })} /> Set as default</label>
            <Button type="submit" disabled={pending} className="sm:col-span-2">{pending && <Loader2 className="animate-spin" />} Save address</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
