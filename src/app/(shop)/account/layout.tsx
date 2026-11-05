import type { Metadata } from "next"
import { Suspense } from "react"
import { requireUser } from "@/server/auth"
import { AccountNav } from "@/components/account/account-nav"

export const metadata: Metadata = { title: { default: "My account", template: "%s · My account" }, robots: { index: false } }

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="container-page grid gap-8 pt-8 pb-16 lg:grid-cols-[230px_1fr] lg:gap-12">
      <aside className="lg:sticky lg:top-[150px] lg:self-start">
        <Suspense fallback={<div className="h-10" />}>
          <AccountNav />
        </Suspense>
      </aside>
      <div className="min-w-0">
        <Suspense fallback={<div className="h-80 animate-pulse bg-muted" />}>
          <Gate>{children}</Gate>
        </Suspense>
      </div>
    </div>
  )
}

async function Gate({ children }: { children: React.ReactNode }) {
  await requireUser("/account")
  return <>{children}</>
}
