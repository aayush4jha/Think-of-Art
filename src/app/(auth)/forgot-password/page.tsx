import type { Metadata } from "next"
import Link from "next/link"
import { ForgotPasswordForm } from "@/components/auth/auth-forms"

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } }

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="display-md">Forgot your password?</h1>
      <p className="mt-2 text-sm text-stone">Enter your email and we’ll send you a link to choose a new one.</p>
      <div className="mt-8"><ForgotPasswordForm /></div>
      <p className="mt-8 text-center text-sm text-stone"><Link href="/login" className="link-underline text-ink">Back to sign in</Link></p>
    </>
  )
}
