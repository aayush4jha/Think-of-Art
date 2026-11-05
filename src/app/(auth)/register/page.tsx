import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { GoogleButton, RegisterForm } from "@/components/auth/auth-forms"
import { safeNext } from "@/lib/validation/auth"

export const metadata: Metadata = { title: "Create an account", robots: { index: false } }

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return (
    <>
      <h1 className="display-md">Create your account</h1>
      <p className="mt-2 text-sm text-stone">Save works, track orders and check out faster.</p>
      <div className="mt-8">
        <Suspense>
          <Content searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  )
}

async function Content({ searchParams }: { searchParams: PageProps<"/register">["searchParams"] }) {
  const sp = await searchParams
  const next = safeNext(typeof sp.next === "string" ? sp.next : null)
  return (
    <>
      <GoogleButton next={next} enabled={process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"} />
      <RegisterForm next={next} />
      <p className="mt-8 text-center text-sm text-stone">Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`} className="link-underline text-ink">Sign in</Link></p>
    </>
  )
}
