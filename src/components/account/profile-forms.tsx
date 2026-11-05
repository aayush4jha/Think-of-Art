"use client"

import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Field } from "@/components/forms/field"
import { ImageUploader, type UploadedImage } from "@/components/forms/image-uploader"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { changeEmail, changePassword, deleteAccount, updateProfile } from "@/server/actions/account"

type Profile = { full_name: string | null; phone: string | null; avatar_url: string | null; marketing_opt_in: boolean; notify_price_drops: boolean; notify_order_updates: boolean }

export function ProfileForm({ profile }: { profile: Profile }) {
  const [v, setV] = useState({ fullName: profile.full_name ?? "", phone: profile.phone ?? "", marketingOptIn: profile.marketing_opt_in, notifyPriceDrops: profile.notify_price_drops, notifyOrderUpdates: profile.notify_order_updates })
  const [avatar, setAvatar] = useState<UploadedImage[]>(profile.avatar_url ? [{ path: null, url: profile.avatar_url, width: null, height: null, alt: "" }] : [])
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [pending, start] = useTransition()
  return (
    <form className="space-y-6" onSubmit={(e) => {
      e.preventDefault()
      start(async () => {
        const res = await updateProfile({ ...v, avatarUrl: avatar[0]?.url ?? "" })
        if (!res.ok) { setErrors(res.fieldErrors ?? {}); toast.error(res.error) } else toast.success(res.message)
      })
    }}>
      <div><p className="mb-2 text-[13px] font-medium">Photo</p><ImageUploader value={avatar} onChange={(x) => setAvatar(x.slice(-1))} bucket="avatars" max={1} label="Photo" /></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="p-name" label="Full name" required error={errors.fullName}><Input id="p-name" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} /></Field>
        <Field id="p-phone" label="Mobile" error={errors.phone}><Input id="p-phone" type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} /></Field>
      </div>
      <fieldset className="space-y-3 border-t border-hairline pt-6">
        <legend className="mb-2 text-[13px] font-medium">Communication</legend>
        <label className="flex items-center justify-between gap-4 text-sm">Newsletter: new arrivals and studio stories <Switch checked={v.marketingOptIn} onCheckedChange={(c) => setV({ ...v, marketingOptIn: c })} /></label>
        <label className="flex items-center justify-between gap-4 text-sm">Price drops and availability on my wishlist <Switch checked={v.notifyPriceDrops} onCheckedChange={(c) => setV({ ...v, notifyPriceDrops: c })} /></label>
        <label className="flex items-center justify-between gap-4 text-sm">Order updates by email <Switch checked={v.notifyOrderUpdates} onCheckedChange={(c) => setV({ ...v, notifyOrderUpdates: c })} /></label>
      </fieldset>
      <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save profile</Button>
    </form>
  )
}

export function SecurityForms({ email }: { email: string }) {
  const [newEmail, setNewEmail] = useState("")
  const [pw, setPw] = useState({ current: "", next: "" })
  const [pwErrors, setPwErrors] = useState<Record<string, string[]>>({})
  const [confirm, setConfirm] = useState("")
  const [pending, start] = useTransition()
  return (
    <div className="space-y-12">
      <section>
        <h2 className="font-display text-2xl">Email</h2>
        <p className="mt-1 text-sm text-stone">Currently <strong className="text-ink">{email}</strong></p>
        <form className="mt-4 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await changeEmail(newEmail); if (r.ok) { toast.success(r.message); setNewEmail("") } else toast.error(r.error) }) }}>
          <label htmlFor="s-email" className="sr-only">New email</label>
          <Input id="s-email" type="email" placeholder="New email address" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          <Button type="submit" variant="outline" disabled={pending || !newEmail}>Change</Button>
        </form>
      </section>
      <section>
        <h2 className="font-display text-2xl">Password</h2>
        <form className="mt-4 max-w-md space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await changePassword(pw); if (r.ok) { toast.success(r.message); setPw({ current: "", next: "" }); setPwErrors({}) } else { setPwErrors(r.fieldErrors ?? {}); toast.error(r.error) } }) }}>
          <Field id="s-current" label="Current password" error={pwErrors.current}><Input id="s-current" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
          <Field id="s-next" label="New password" error={pwErrors.next} hint="At least 8 characters with a letter and a number"><Input id="s-next" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
          <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Update password</Button>
        </form>
      </section>
      <section className="border-t border-hairline pt-8">
        <h2 className="font-display text-2xl text-destructive">Delete account</h2>
        <p className="mt-1 max-w-lg text-sm text-stone">This permanently deletes your profile, addresses, wishlist and reviews. Order records are kept for tax purposes but no longer linked to you.</p>
        <AlertDialog>
          <AlertDialogTrigger asChild><Button variant="destructive" className="mt-4">Delete my account</Button></AlertDialogTrigger>
          <AlertDialogContent className="rounded-[2px]">
            <AlertDialogHeader><AlertDialogTitle>Delete your account?</AlertDialogTitle><AlertDialogDescription>This can’t be undone. Type DELETE to confirm.</AlertDialogDescription></AlertDialogHeader>
            <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Type DELETE to confirm" />
            <AlertDialogFooter>
              <AlertDialogCancel>Keep account</AlertDialogCancel>
              <AlertDialogAction disabled={confirm !== "DELETE" || pending} onClick={(e) => { e.preventDefault(); start(async () => { const r = await deleteAccount(confirm); if (r && !r.ok) toast.error(r.error) }) }}>Delete permanently</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </div>
  )
}
