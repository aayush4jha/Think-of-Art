import type { Metadata } from "next"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { PageHeader } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { CouponForm } from "@/components/admin/sales/coupon-form"
import { saveCoupon } from "@/server/actions/admin/coupons"

export const metadata: Metadata = { title: "New coupon" }

export default function NewCouponPage() {
  return <Suspense fallback={<AdminSkeleton />}><NewCoupon /></Suspense>
}

async function NewCoupon() {
  await requireStaffPage()
  const supabase = await createClient()
  const [{ data: categories }] = await Promise.all([
    supabase.from("categories").select("id, name").is("term_id", null).order("sort_order"),
  ])
  return (
    <>
      <PageHeader back={{ href: "/admin/coupons", label: "Coupons" }} title="New coupon" />
      <CouponForm action={saveCoupon} categories={categories ?? []} />
    </>
  )
}
