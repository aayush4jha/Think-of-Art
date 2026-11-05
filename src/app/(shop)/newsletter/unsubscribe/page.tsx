import type { Metadata } from "next"
import { Suspense } from "react"
import { connection } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } }

export default function UnsubscribePage({ searchParams }: PageProps<"/newsletter/unsubscribe">) {
  return (
    <div className="container-page max-w-lg pt-20 pb-24 text-center">
      <Suspense fallback={<p>One moment…</p>}><Result searchParams={searchParams} /></Suspense>
    </div>
  )
}

async function Result({ searchParams }: { searchParams: PageProps<"/newsletter/unsubscribe">["searchParams"] }) {
  await connection()
  const sp = await searchParams
  const token = typeof sp.token === "string" && /^[a-f0-9]{48}$/.test(sp.token) ? sp.token : null
  if (!token) return <><h1 className="display-md">Link not valid</h1><p className="mt-3 text-stone">This unsubscribe link is incomplete. Use the link in the latest email you received.</p></>
  const { data } = await createAdminClient().from("newsletter_subscribers").update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() }).eq("unsubscribe_token", token).select("email").maybeSingle()
  return data ? (
    <><h1 className="display-md">You’re unsubscribed</h1><p className="mt-3 text-stone">{data.email} won’t receive our newsletter any more. Order and account emails are not affected.</p></>
  ) : (
    <><h1 className="display-md">Link not valid</h1><p className="mt-3 text-stone">We couldn’t find this subscription — you may already be unsubscribed.</p></>
  )
}
