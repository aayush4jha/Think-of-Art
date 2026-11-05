"use client"

import { Input } from "@/components/ui/input"
import { Field } from "@/components/forms/field"
import type { ActionResult } from "@/lib/action-result"
import { ActionForm } from "./action-form"

type FormAction = (prev: ActionResult<unknown> | null, fd: FormData) => Promise<ActionResult<unknown>>

export function BlockForm({ action, blocked }: { action: FormAction; blocked: boolean }) {
  return (
    <ActionForm action={action} submitLabel={blocked ? "Unblock account" : "Block account"} submitVariant={blocked ? "outline" : "destructive"}>
      {({ errors }) => (
        <div className="space-y-3">
          <input type="hidden" name="block" value={blocked ? "0" : "1"} />
          {!blocked && (
            <Field id="blk-reason" label="Reason (internal)" required error={errors.reason}>
              <Input id="blk-reason" name="reason" maxLength={300} placeholder="e.g. Repeated fraudulent chargebacks" />
            </Field>
          )}
          <p className="text-xs text-stone">{blocked ? "They will be able to sign in again." : "Signs them out on the next session refresh and prevents sign-in and checkout."}</p>
        </div>
      )}
    </ActionForm>
  )
}
