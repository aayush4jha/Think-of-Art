import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { GoogleButton, LoginForm } from "@/components/auth/auth-forms"
import { safeNext } from "@/lib/validation/auth"

export const metadata: Metadata = { title: "Sign in", robots: { index: false } }

const ERRORS: Record<string, string> = {
  link_expired: "That link has expired or was already used. Please request a new one.",
  oauth: "Google sign-in didn't complete. Please try again.",
  suspended: "This account has been suspended. Please contact support.",
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="display-md">Welcome back</h1>
      <p className="mt-2 text-sm text-stone">Sign in to your collection, orders and saved works.</p>
      <div className="mt-8">
        <Suspense>
          <Content searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  )
}

async function Content({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams
  const next = safeNext(typeof sp.next === "string" ? sp.next : null)
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : null
  return (
    <>
      {error && <p className="mb-6 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">{error}</p>}
      <GoogleButton next={next} enabled={process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"} />
      <LoginForm next={next} />
      <p className="mt-8 text-center text-sm text-stone">New to Think Of Art? <Link href={`/register?next=${encodeURIComponent(next)}`} className="link-underline text-ink">Create an account</Link></p>
    </>
  )
}
