"use client"

import { useState } from "react"
import { Loader2, UserPlus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { grantRole, revokeRole } from "@/server/actions/admin/settings-team"
import { ConfirmAction, useActionRunner } from "./common"

type Role = "admin" | "staff" | "advisor"

export function GrantRoleForm() {
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<Role>("staff")
  const { pending, run } = useActionRunner()
  return (
    <form
      className="flex flex-wrap items-end gap-2 border border-hairline bg-white p-4"
      onSubmit={(e) => {
        e.preventDefault()
        run(() => grantRole(email, role), { onDone: (r) => r.ok && setEmail("") })
      }}
    >
      <label className="min-w-[240px] flex-1 text-sm">
        <span className="mb-1.5 block text-[13px] font-medium">Account email</span>
        <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
      </label>
      <label className="text-sm">
        <span className="mb-1.5 block text-[13px] font-medium">Role</span>
        <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="h-11 border border-input bg-white px-3 text-sm">
          <option value="staff">Staff — orders, catalogue, content</option>
          <option value="advisor">Advisor — advisory requests & inquiries</option>
          <option value="admin">Admin — everything incl. settings</option>
        </select>
      </label>
      <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <UserPlus />} Grant</Button>
    </form>
  )
}

export function RevokeRole({ userId, role, name }: { userId: string; role: Role; name: string }) {
  return (
    <ConfirmAction
      label={<>{role} <X className="size-3" /></>}
      variant="outline"
      size="xs"
      title={`Remove ${role} access from ${name}?`}
      description="They will lose access immediately."
      confirmLabel="Remove"
      destructive
      action={() => revokeRole(userId, role)}
    />
  )
}
