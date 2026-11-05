import Image from "next/image"
import Link from "next/link"
import { Package } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { StatusBadge } from "@/components/admin/ui"
import { EmptyState } from "@/components/common/empty-state"
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants"
import { formatDate, formatPrice } from "@/lib/format"

export const metadata = { title: "Orders" }

export default async function OrdersPage() {
  const viewer = await requireUser("/account/orders")
  const { data: orders } = await (await createClient())
    .from("orders")
    .select("id, order_number, status, payment_status, payment_method, total_paise, placed_at, order_items(title, image_url, quantity)")
    .eq("user_id", viewer.id)
    .order("placed_at", { ascending: false })
    .limit(100)
  if (!orders?.length) return <EmptyState icon={Package} title="No orders yet" description="When you buy a work it will appear here with live tracking." action={{ label: "Discover art", href: "/art" }} />
  return (
    <div>
      <h1 className="display-md">Orders & tracking</h1>
      <ul className="mt-8 space-y-4">
        {orders.map((o) => (
          <li key={o.id} className="border border-hairline bg-white">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-hairline px-5 py-3 text-sm">
              <span className="font-medium">{o.order_number}</span>
              <span className="text-stone">{formatDate(o.placed_at)}</span>
              <span className="text-stone">{PAYMENT_STATUS_LABELS[o.payment_status]}{o.payment_method === "test" ? " · TEST" : ""}</span>
              <span className="ml-auto"><StatusBadge status={o.status} label={ORDER_STATUS_LABELS[o.status]} /></span>
            </div>
            <div className="flex items-center gap-4 px-5 py-4">
              <span className="flex -space-x-3">
                {o.order_items.slice(0, 4).map((i, k) => <span key={k} className="relative size-14 overflow-hidden border-2 border-white bg-wall">{i.image_url && <Image src={i.image_url} alt="" fill sizes="56px" className="object-cover" />}</span>)}
              </span>
              <p className="min-w-0 flex-1 truncate text-sm">{o.order_items.map((i) => i.title).join(", ")}</p>
              <span className="text-sm font-medium tabular-nums">{formatPrice(o.total_paise)}</span>
              <Link href={`/account/orders/${o.id}`} className="text-sm link-underline">Details</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
