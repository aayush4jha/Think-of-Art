import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Wordmark } from "@/components/brand/logo"

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-20 text-center">
      <Link href="/" aria-label="Home"><Wordmark /></Link>
      <p className="eyebrow mt-12">404</p>
      <h1 className="display-lg mt-3">This page has left the gallery</h1>
      <p className="mt-3 max-w-md text-stone">The work or page you were looking for may have been sold, moved or never existed.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild><Link href="/art">Browse artworks</Link></Button>
        <Button asChild variant="outline"><Link href="/">Go home</Link></Button>
      </div>
    </main>
  )
}
