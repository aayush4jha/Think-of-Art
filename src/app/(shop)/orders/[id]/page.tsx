import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { CheckCircle2, Clock, XCircle } from "lucide-react"
import { canAccessOrder } from "@/server/services/orders"
import { getOrderDetail } from "@/server/queries/orders"
import { getViewer } from "@/server/auth"
import { getSettings } from "@/server/settings"
import { OrderItemsAndTotals, OrderShipments, OrderTimeline } from "@/components/orders/order-view"
import { PayNowButton } from "@/components/orders/pay-now-button"
import { Button } from "@/components/ui/button"
import { ORDER_STATUS_LABELS } from "@/lib/constants"
import { formatDateTime } from "@/lib/format"

export const metadata: Metadata = { title: "Your order", robots: { index: false } }

export default function OrderPage(props: PageProps<"/orders/[id]">) {
  return (
    <div className="container-page pt-10 pb-16">
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}>
        <OrderContent {...props} />
      </Suspense>
    </div>
  )
}

async function OrderContent({ params, searchParams }: PageProps<"/orders/[id]">) {
  const { id } = await params
  const sp = await searchParams
  const token = typeof sp.token === "string" ? sp.token : null
  if (!/^[0-9a-f-]{36}$/.test(id) || !(await canAccessOrder(id, token))) notFound()
  const [order, viewer, settings] = await Promise.all([getOrderDetail(id), getViewer(), getSettings()])
  if (!order) notFound()

  const justPlaced = sp.placed === "1"
  const failed = sp.payment === "failed"
  const pending = order.status === "pending_payment"
  const Icon = pending ? Clock : ["cancelled", "expired", "payment_failed"].includes(order.status) ? XCircle : CheckCircle2

  return (
    <>
      <div className="mx-auto max-w-3xl text-center">
        <Icon className="mx-auto size-10 text-ink" strokeWidth={1.3} />
        <p className="eyebrow mt-5">Order {order.order_number}</p>
        <h1 className="display-lg mt-3">
          {pending ? (failed ? "Payment didn't go through" : "Awaiting payment") : justPlaced ? "Thank you for your order" : ORDER_STATUS_LABELS[order.status]}
        </h1>
        <p className="mt-3 text-stone">
          {pending
            ? `Your artwork is reserved until ${order.reservation_expires_at ? formatDateTime(order.reservation_expires_at) : "shortly"}. Complete payment to confirm the order.`
            : justPlaced
              ? `We've emailed a confirmation to ${order.email}. We're preparing your artwork and will update you at every step.`
              : `Placed ${formatDateTime(order.placed_at)}`}
        </p>
        {pending && (
          <div className="mt-6 flex justify-center">
            <PayNowButton orderId={order.id} token={token} siteName={settings.general.site_name} />
          </div>
        )}
      </div>

      <div className="mx-auto mt-14 grid max-w-5xl gap-12 lg:grid-cols-[260px_1fr]">
        <div>
          <h2 className="eyebrow mb-4">Progress</h2>
          <OrderTimeline order={order} />
        </div>
        <div className="space-y-8">
          <OrderShipments order={order} />
          <OrderItemsAndTotals order={order} />
        </div>
      </div>

      <div className="mt-14 flex flex-wrap justify-center gap-3">
        {viewer ? <Button asChild variant="outline"><Link href={`/account/orders/${order.id}`}>View in my account</Link></Button> : <Button asChild variant="outline"><Link href="/register">Create an account to track orders</Link></Button>}
        <Button asChild><Link href="/art">Continue exploring</Link></Button>
      </div>
    </>
  )
}
