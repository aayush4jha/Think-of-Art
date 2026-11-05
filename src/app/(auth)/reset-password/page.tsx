import type { Metadata } from "next"
import { ResetPasswordForm } from "@/components/auth/auth-forms"

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } }

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="display-md">Choose a new password</h1>
      <p className="mt-2 text-sm text-stone">You’re signed in through your reset link. Pick something you haven’t used before.</p>
      <div className="mt-8"><ResetPasswordForm /></div>
    </>
  )
}
