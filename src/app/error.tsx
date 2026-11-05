"use client"

import Link from "next/link"
import { useEffect } from "react"
import { Button } from "@/components/ui/button"

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <main id="main" className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-20 text-center">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="display-md mt-3">We couldn’t load this page</h1>
      <p className="mt-3 max-w-md text-sm text-stone">Please try again. If it keeps happening, contact us and quote reference {error.digest ?? "—"}.</p>
      <div className="mt-8 flex gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline"><Link href="/">Go home</Link></Button>
      </div>
    </main>
  )
}
