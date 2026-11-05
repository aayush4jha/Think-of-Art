import Image from "next/image"
import Link from "next/link"
import { ExternalLink, Package } from "lucide-react"
import type { OrderDetail } from "@/server/queries/orders"
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, TRACKING_STEPS } from "@/lib/constants"
import { formatDate, formatDateTime, formatPrice, formatPricePrecise } from "@/lib/format"
import { cn } from "@/lib/utils"

export function OrderTimeline({ order }: { order: OrderDetail }) {
  const closed = ["cancelled", "returned", "expired", "payment_failed"].includes(order.status)
  const reached = new Map(order.order_status_history.map((h) => [h.status, h.created_at]))
  const currentIndex = TRACKING_STEPS.findIndex((s) => s.status === order.status)
  return (
    <div>
      {closed && (
        <p className="mb-5 border border-vermilion/30 bg-vermilion/5 px-4 py-3 text-sm text-vermilion">
          {ORDER_STATUS_LABELS[order.status]}{order.cancel_reason ? ` — ${order.cancel_reason}` : ""}
        </p>
      )}
      <ol className="relative space-y-5 border-l border-hairline pl-6">
        {TRACKING_STEPS.map((s, i) => {
          const at = reached.get(s.status) ?? (i === 0 ? order.placed_at : null)
          const done = !closed && (i <= currentIndex || Boolean(at))
          return (
            <li key={s.status} className="relative">
              <span className={cn("absolute top-1 -left-[31px] size-3 rounded-full border-2", done ? "border-ink bg-ink" : "border-hairline bg-paper")} />
              <p className={cn("text-sm", done ? "font-medium" : "text-stone")}>{s.label}</p>
              {at && <p className="text-xs text-stone">{formatDateTime(at)}</p>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function OrderShipments({ order }: { order: OrderDetail }) {
  if (order.shipments.length === 0) return null
  return (
    <div className="space-y-4">
      {order.shipments.map((s) => {
        const events = (Array.isArray(s.events) ? s.events : []) as { at: string; status: string; location?: string }[]
        return (
          <div key={s.id} className="border border-hairline bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm font-medium"><Package className="size-4" /> {s.courier_name ?? "Courier"} {s.tracking_number && <span className="font-normal text-stone">· {s.tracking_number}</span>}</p>
              {s.tracking_url && (
                <a href={s.tracking_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm link-underline">Track with courier <ExternalLink className="size-3.5" /></a>
              )}
            </div>
            {events.length > 0 && (
              <ul className="mt-4 space-y-2 text-sm">
                {[...events].reverse().map((e, i) => (
                  <li key={i} className="flex justify-between gap-4"><span>{e.status}{e.location ? <span className="text-stone"> · {e.location}</span> : null}</span><span className="shrink-0 text-xs text-stone">{formatDateTime(e.at)}</span></li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function OrderItemsAndTotals({ order }: { order: OrderDetail }) {
  const ship = order.shipping_address as Record<string, string | null>
  const isTest = order.payment_method === "test"
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <ul className="divide-y divide-hairline border-y border-hairline">
        {order.order_items.map((i) => (
          <li key={i.id} className="flex gap-4 py-4">
            <span className="art-frame relative size-20 shrink-0">{i.image_url && <Image src={i.image_url} alt="" fill sizes="80px" className="object-contain p-2" />}</span>
            <div className="min-w-0 flex-1 text-sm">
              {i.slug ? <Link href={`/artwork/${i.slug}`} className="font-medium hover:underline underline-offset-4">{i.title}</Link> : <p className="font-medium">{i.title}</p>}
              {i.quantity > 1 && <p className="text-stone">Qty {i.quantity}</p>}
            </div>
            <p className="text-sm tabular-nums">{formatPrice(i.unit_price_paise * i.quantity)}</p>
          </li>
        ))}
      </ul>
      <div className="space-y-5 text-sm">
        <dl className="space-y-2">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal_paise)}</dd></div>
          {order.discount_paise > 0 && <div className="flex justify-between"><dt>Discount{order.coupon_code ? ` (${order.coupon_code})` : ""}</dt><dd className="text-success">− {formatPrice(order.discount_paise)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{order.shipping_paise ? formatPrice(order.shipping_paise) : "Free"}</dd></div>
          {order.cod_fee_paise > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatPrice(order.cod_fee_paise)}</dd></div>}
          {!order.prices_include_tax && <div className="flex justify-between"><dt>GST</dt><dd>{formatPricePrecise(order.tax_paise)}</dd></div>}
          <div className="flex justify-between border-t border-hairline pt-2 text-base font-medium"><dt>Total</dt><dd>{formatPrice(order.total_paise)}</dd></div>
          {order.prices_include_tax && order.tax_paise > 0 && <div className="flex justify-between text-xs text-stone"><dt>Includes GST</dt><dd>{formatPricePrecise(order.tax_paise)}</dd></div>}
          {order.refunded_paise > 0 && <div className="flex justify-between text-xs"><dt>Refunded</dt><dd>{formatPricePrecise(order.refunded_paise)}</dd></div>}
        </dl>
        <div>
          <p className="eyebrow mb-1.5">Payment</p>
          <p>{PAYMENT_METHOD_LABELS[order.payment_method]} · {PAYMENT_STATUS_LABELS[order.payment_status]} {isTest && <span className="ml-1 bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-warning">TEST</span>}</p>
        </div>
        <div>
          <p className="eyebrow mb-1.5">Shipping to</p>
          <p className="leading-relaxed text-ink/85">{ship.full_name}<br />{[ship.line1, ship.line2].filter(Boolean).join(", ")}<br />{ship.city}, {ship.state} {ship.postal_code}</p>
        </div>
        {order.estimated_delivery_date && !["cancelled", "delivered", "expired"].includes(order.status) && (
          <div><p className="eyebrow mb-1.5">Estimated delivery</p><p>By {formatDate(order.estimated_delivery_date)}</p></div>
        )}
      </div>
    </div>
  )
}
