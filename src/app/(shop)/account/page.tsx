import Image from "next/image"
import Link from "next/link"
import { Heart, Package, Sparkles } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { StatusBadge } from "@/components/admin/ui"
import { ORDER_STATUS_LABELS } from "@/lib/constants"
import { formatDate, formatPrice } from "@/lib/format"
import { ClientArtworkRail } from "@/components/artwork/recent-artworks"

export default async function AccountOverview({ searchParams }: PageProps<"/account">) {
  const viewer = await requireUser("/account")
  const sp = await searchParams
  const supabase = await createClient()
  const [{ data: orders }, { data: wl }, { count: unread }] = await Promise.all([
    supabase.from("orders").select("id, order_number, status, total_paise, placed_at, order_items(image_url)").eq("user_id", viewer.id).order("placed_at", { ascending: false }).limit(3),
    supabase.from("wishlists").select("wishlist_items(artwork_id)").eq("user_id", viewer.id).maybeSingle(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", viewer.id).is("read_at", null),
  ])
  const name = viewer.profile?.full_name?.split(" ")[0] ?? "there"
  return (
    <div className="space-y-10">
      {sp.welcome === "1" && <p className="border border-success/30 bg-success/5 px-4 py-3 text-sm text-success" role="status">Your email is verified — welcome to Think Of Art.</p>}
      {sp.password === "updated" && <p className="border border-success/30 bg-success/5 px-4 py-3 text-sm text-success" role="status">Your password has been updated.</p>}
      <div>
        <p className="eyebrow">My account</p>
        <h1 className="display-md mt-2">Hello, {name}</h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { href: "/account/orders", icon: Package, label: "Orders", value: orders?.length ? `${orders.length}${orders.length === 3 ? "+" : ""} recent` : "None yet" },
          { href: "/wishlist", icon: Heart, label: "Wishlist", value: `${wl?.wishlist_items.length ?? 0} saved` },
          { href: "/account/notifications", icon: Sparkles, label: "Notifications", value: `${unread ?? 0} unread` },
        ].map((c) => (
          <Link key={c.href} href={c.href} className="flex items-center gap-4 border border-hairline bg-white p-5 hover:border-ink">
            <c.icon className="size-5 text-stone" strokeWidth={1.6} />
            <span><span className="block text-sm font-medium">{c.label}</span><span className="text-sm text-stone">{c.value}</span></span>
          </Link>
        ))}
      </div>
      <section>
        <div className="mb-4 flex items-end justify-between"><h2 className="font-display text-2xl">Recent orders</h2><Link href="/account/orders" className="text-sm link-underline">All orders</Link></div>
        {orders?.length ? (
          <ul className="divide-y divide-hairline border-y border-hairline">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/account/orders/${o.id}`} className="flex items-center gap-4 py-4 hover:bg-muted/40">
                  <span className="flex -space-x-3">
                    {o.order_items.slice(0, 3).map((i, k) => <span key={k} className="relative size-12 overflow-hidden border-2 border-paper bg-wall">{i.image_url && <Image src={i.image_url} alt="" fill sizes="48px" className="object-cover" />}</span>)}
                  </span>
                  <span className="min-w-0 flex-1 text-sm"><span className="block font-medium">{o.order_number}</span><span className="text-stone">{formatDate(o.placed_at)}</span></span>
                  <StatusBadge status={o.status} label={ORDER_STATUS_LABELS[o.status]} />
                  <span className="w-24 text-right text-sm tabular-nums">{formatPrice(o.total_paise)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone">No orders yet. <Link href="/art" className="link-underline text-ink">Start exploring</Link></p>
        )}
      </section>
      <div className="-mx-4 sm:-mx-6 lg:-mx-10"><ClientArtworkRail mode="recommended" title="Recommended for you" limit={4} /></div>
    </div>
  )
}
