"use client"

import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Field } from "@/components/forms/field"
import { ORDER_STATUS_LABELS } from "@/lib/constants"
import type { ActionResult } from "@/lib/action-result"
import { ActionForm } from "./action-form"

type FormAction = (prev: ActionResult<unknown> | null, fd: FormData) => Promise<ActionResult<unknown>>

const Check = ({ name, label, defaultChecked = true }: { name: string; label: string; defaultChecked?: boolean }) => (
  <label className="flex items-center gap-2 text-sm"><Checkbox name={name} defaultChecked={defaultChecked} /> {label}</label>
)

export function StatusForm({ action, options }: { action: FormAction; options: string[] }) {
  return (
    <ActionForm action={action} submitLabel="Update status">
      {({ errors }) => (
        <div className="space-y-3">
          <Field id="st-status" label="New status" error={errors.status}>
            <select id="st-status" name="status" className="h-10 w-full border border-input bg-white px-3 text-sm">
              {options.map((o) => <option key={o} value={o}>{ORDER_STATUS_LABELS[o as keyof typeof ORDER_STATUS_LABELS] ?? o}</option>)}
            </select>
          </Field>
          <Field id="st-note" label="Note shown to the customer" hint="Optional — a sensible default is used"><Input id="st-note" name="note" maxLength={500} /></Field>
          <Check name="notify" label="Email the customer (shipped / delivered)" />
        </div>
      )}
    </ActionForm>
  )
}

export function CancelForm({ action, paid }: { action: FormAction; paid: boolean }) {
  return (
    <ActionForm action={action} submitLabel="Cancel order" submitVariant="destructive">
      {({ errors }) => (
        <div className="space-y-3">
          <p className="text-xs text-stone">Restores stock and releases the coupon.{paid && " The customer has paid — issue a refund afterwards."}</p>
          <Field id="cx-reason" label="Reason" required error={errors.reason}><Input id="cx-reason" name="reason" maxLength={300} placeholder="e.g. Artwork damaged at the studio" /></Field>
          <Check name="notify" label="Email the customer" />
        </div>
      )}
    </ActionForm>
  )
}

export function RefundForm({ action, refundableRupees, provider }: { action: FormAction; refundableRupees: number; provider: string }) {
  return (
    <ActionForm action={action} submitLabel="Issue refund">
      {({ errors }) => (
        <div className="space-y-3">
          <p className="text-xs text-stone">
            {provider === "razorpay" && "The refund is sent to Razorpay and goes back to the original payment method."}
            {provider === "test" && "Test payment: a simulated refund is recorded. No money moves."}
            {provider === "cod" && "Cash on delivery: transfer the money to the customer first, then record the bank reference here."}
          </p>
          <Field id="rf-amount" label="Amount (₹)" hint={`Leave empty to refund the full remaining ₹${refundableRupees.toFixed(2)}`} error={errors.amountRupees}>
            <Input id="rf-amount" name="amountRupees" inputMode="decimal" placeholder={refundableRupees.toFixed(2)} />
          </Field>
          <Field id="rf-reason" label="Reason" required error={errors.reason}><Input id="rf-reason" name="reason" maxLength={300} /></Field>
          {provider === "cod" && (
            <>
              <Field id="rf-ref" label="Bank transfer reference (UTR)" required error={errors.reference}><Input id="rf-ref" name="reference" maxLength={80} /></Field>
              <Check name="confirmManual" label="I confirm the money has been transferred" defaultChecked={false} />
            </>
          )}
        </div>
      )}
    </ActionForm>
  )
}

export function ShipmentForm({ action, canMarkShipped }: { action: FormAction; canMarkShipped: boolean }) {
  return (
    <ActionForm action={action} submitLabel="Add shipment">
      {({ errors }) => (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="sh-courier" label="Courier" required error={errors.courierName}><Input id="sh-courier" name="courierName" placeholder="Blue Dart, Delhivery…" /></Field>
          <Field id="sh-awb" label="Tracking number" required error={errors.trackingNumber}><Input id="sh-awb" name="trackingNumber" /></Field>
          <Field id="sh-url" label="Tracking URL" error={errors.trackingUrl} className="sm:col-span-2"><Input id="sh-url" name="trackingUrl" type="url" placeholder="https://" /></Field>
          <Field id="sh-eta" label="Estimated delivery" error={errors.estimatedDelivery}><Input id="sh-eta" name="estimatedDelivery" type="date" /></Field>
          <div className="space-y-2 pt-6">
            {canMarkShipped && <Check name="markShipped" label="Mark order as shipped" />}
            {canMarkShipped && <Check name="notify" label="Email the customer" />}
          </div>
        </div>
      )}
    </ActionForm>
  )
}

export function NoteForm({ action }: { action: FormAction }) {
  return (
    <ActionForm action={action} submitLabel="Add note" submitVariant="outline">
      {({ errors }) => (
        <Field id="note-body" label="Internal note" hint="Visible to staff only" error={errors.body ?? errors._form}>
          <Textarea id="note-body" name="body" rows={3} maxLength={5000} />
        </Field>
      )}
    </ActionForm>
  )
}
