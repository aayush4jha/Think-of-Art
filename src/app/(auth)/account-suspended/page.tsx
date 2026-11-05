import type { Metadata } from "next"
import { signOut } from "@/server/actions/auth"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Account suspended", robots: { index: false } }

export default function SuspendedPage() {
  return (
    <>
      <h1 className="display-md">Account suspended</h1>
      <p className="mt-3 text-sm text-stone">Your account has been suspended. If you think this is a mistake, please contact our support team and we’ll look into it.</p>
      <form action={signOut} className="mt-8"><Button type="submit" variant="outline">Sign out</Button></form>
    </>
  )
}
