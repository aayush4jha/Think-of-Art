"use client"

import Link from "next/link"
import { useActionState, useState, useTransition } from "react"
import { Eye, EyeOff, Loader2, MailCheck } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FormMessage } from "@/components/forms/field"
import { requestPasswordReset, resendVerification, signIn, signInWithGoogle, signUp, updatePassword } from "@/server/actions/auth"

function PasswordInput({ id, name, autoComplete, invalid }: { id: string; name: string; autoComplete: string; invalid?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Input id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required aria-invalid={invalid} className="pr-11" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center text-stone hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

export function GoogleButton({ next, enabled }: { next: string; enabled: boolean }) {
  if (!enabled) return null
  return (
    <>
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <Button type="submit" variant="outline" className="w-full">
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3Z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z"/></svg>
          Continue with Google
        </Button>
      </form>
      <div className="my-6 flex items-center gap-3 text-xs text-stone"><span className="h-px flex-1 bg-hairline" />or<span className="h-px flex-1 bg-hairline" /></div>
    </>
  )
}

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signIn, null)
  const [email, setEmail] = useState("")
  const [resending, startResend] = useTransition()
  const unconfirmed = state && !state.ok && state.fieldErrors?.email?.[0] === "EMAIL_NOT_CONFIRMED"
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <Field id="email" label="Email">
        <Input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field id="password" label={<span className="flex w-full justify-between">Password <Link href="/forgot-password" className="text-xs font-normal text-stone hover:text-ink">Forgot password?</Link></span>}>
        <PasswordInput id="password" name="password" autoComplete="current-password" />
      </Field>
      {state && !state.ok && <FormMessage state={state} />}
      {unconfirmed && (
        <button type="button" disabled={resending} onClick={() => startResend(async () => { const r = await resendVerification(email); if (r.ok) toast.success(r.message); else toast.error(r.error) })} className="text-sm underline underline-offset-4">
          {resending ? "Sending…" : "Resend verification email"}
        </button>
      )}
      <Button type="submit" className="w-full" size="lg" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Sign in</Button>
    </form>
  )
}

export function RegisterForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signUp, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  if (state?.ok) {
    return (
      <div className="text-center">
        <MailCheck className="mx-auto size-10" strokeWidth={1.3} />
        <h2 className="mt-4 font-display text-3xl">Check your inbox</h2>
        <p className="mt-2 text-sm text-stone">We sent a verification link to <strong className="text-ink">{state.data.email}</strong>. Click it to activate your account.</p>
        <Button asChild variant="outline" className="mt-6"><Link href="/login">Back to sign in</Link></Button>
      </div>
    )
  }
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <Field id="fullName" label="Full name" error={fe?.fullName}><Input id="fullName" name="fullName" autoComplete="name" required aria-invalid={!!fe?.fullName} /></Field>
      <Field id="email" label="Email" error={fe?.email}><Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!fe?.email} /></Field>
      <Field id="password" label="Password" error={fe?.password} hint="At least 8 characters with a letter and a number"><PasswordInput id="password" name="password" autoComplete="new-password" invalid={!!fe?.password} /></Field>
      <label className="flex items-start gap-2.5 text-sm"><Checkbox name="marketing" className="mt-0.5" /> Send me new arrivals and studio stories (optional)</label>
      <label className="flex items-start gap-2.5 text-sm"><Checkbox name="terms" className="mt-0.5" aria-invalid={!!fe?.terms} /> <span>I agree to the <Link href="/terms-and-conditions" className="link-underline">terms</Link> and <Link href="/privacy-policy" className="link-underline">privacy policy</Link>.</span></label>
      {state && !state.ok && <FormMessage state={state} />}
      <Button type="submit" className="w-full" size="lg" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Create account</Button>
    </form>
  )
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, null)
  return (
    <form action={action} className="space-y-5" noValidate>
      <Field id="email" label="Email"><Input id="email" name="email" type="email" autoComplete="email" required /></Field>
      <FormMessage state={state} />
      <Button type="submit" className="w-full" size="lg" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Send reset link</Button>
    </form>
  )
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form action={action} className="space-y-5" noValidate>
      <Field id="password" label="New password" error={fe?.password} hint="At least 8 characters with a letter and a number"><PasswordInput id="password" name="password" autoComplete="new-password" invalid={!!fe?.password} /></Field>
      <Field id="confirm" label="Confirm new password" error={fe?.confirm}><PasswordInput id="confirm" name="confirm" autoComplete="new-password" invalid={!!fe?.confirm} /></Field>
      {state && !state.ok && !fe && <FormMessage state={state} />}
      <Button type="submit" className="w-full" size="lg" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Update password</Button>
    </form>
  )
}
