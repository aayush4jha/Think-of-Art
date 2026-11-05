import Link from "next/link"
import { notFound } from "next/navigation"
import { FileText, LifeBuoy, Star } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { getOrderDetail } from "@/server/queries/orders"
import { getSettings } from "@/server/settings"
import { OrderItemsAndTotals, OrderShipments, OrderTimeline } from "@/components/orders/order-view"
import { PayNowButton } from "@/components/orders/pay-now-button"
import { CancelOrderButton } from "@/components/account/order-actions"
import { StatusBadge } from "@/components/admin/ui"
import { Button } from "@/components/ui/button"
import { ORDER_STATUS_LABELS } from "@/lib/constants"
import { formatDateTime } from "@/lib/format"

export const metadata = { title: "Order details" }

export default async function AccountOrderPage({ params }: PageProps<"/account/orders/[id]">) {
  const { id } = await params
  const viewer = await requireUser(`/account/orders/${id}`)
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  // Ownership via RLS, then the detailed (service-role) read
  const { data: own } = await (await createClient()).from("orders").select("id").eq("id", id).eq("user_id", viewer.id).maybeSingle()
  if (!own) notFound()
  const [order, settings] = await Promise.all([getOrderDetail(id), getSettings()])
  if (!order) notFound()
  const cancellable = ["pending_payment", "confirmed"].includes(order.status)
  const delivered = order.status === "delivered"

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/account/orders" className="text-xs text-stone hover:text-ink">← All orders</Link>
          <h1 className="display-md mt-2">Order {order.order_number}</h1>
          <p className="mt-1 text-sm text-stone">Placed {formatDateTime(order.placed_at)} · <StatusBadge status={order.status} label={ORDER_STATUS_LABELS[order.status]} /></p>
        </div>
        <div className="flex flex-wrap gap-2">
          {order.status === "pending_payment" && <PayNowButton orderId={order.id} token={null} siteName={settings.general.site_name} />}
          {order.payment_status !== "unpaid" && <Button asChild variant="outline"><Link href={`/invoices/${order.id}`} target="_blank"><FileText /> Invoice</Link></Button>}
          <Button asChild variant="outline"><Link href={`/account/support/new?order=${order.id}`}><LifeBuoy /> Get help</Link></Button>
          {cancellable && <CancelOrderButton orderId={order.id} paid={order.payment_status === "paid"} />}
        </div>
      </div>
      <div className="grid gap-12 lg:grid-cols-[240px_1fr]">
        <div><h2 className="eyebrow mb-4">Tracking</h2><OrderTimeline order={order} /></div>
        <div className="space-y-8">
          <OrderShipments order={order} />
          <OrderItemsAndTotals order={order} />
          {delivered && (
            <div className="border border-hairline bg-white p-5">
              <p className="font-medium">How are you enjoying your art?</p>
              <ul className="mt-3 space-y-2">
                {order.order_items.filter((i) => i.artwork_id).map((i) => (
                  <li key={i.id}><Link href={`/account/reviews?artwork=${i.artwork_id}`} className="inline-flex items-center gap-2 text-sm link-underline"><Star className="size-4" /> Review “{i.title}”</Link></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
