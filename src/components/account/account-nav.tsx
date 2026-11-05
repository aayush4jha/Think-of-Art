"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bell, Clock, Heart, LifeBuoy, MapPin, Package, Receipt, Settings, Star, User, LayoutGrid } from "lucide-react"
import { cn } from "@/lib/utils"

const ITEMS = [
  { href: "/account", label: "Overview", icon: LayoutGrid },
  { href: "/account/orders", label: "Orders & tracking", icon: Package },
  { href: "/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/account/payments", label: "Payment history", icon: Receipt },
  { href: "/account/reviews", label: "Reviews", icon: Star },
  { href: "/account/recently-viewed", label: "Recently viewed", icon: Clock },
  { href: "/account/notifications", label: "Notifications", icon: Bell },
  { href: "/account/support", label: "Support", icon: LifeBuoy },
  { href: "/account/profile", label: "Profile", icon: User },
  { href: "/account/settings", label: "Settings", icon: Settings },
]

export function AccountNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="Account" className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
      {ITEMS.map((i) => {
        const active = i.href === "/account" ? pathname === "/account" : pathname.startsWith(i.href)
        return (
          <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined} className={cn("flex shrink-0 items-center gap-2.5 px-3 py-2 text-sm whitespace-nowrap", active ? "bg-ink text-paper" : "text-ink/80 hover:bg-muted")}>
            <i.icon className="size-4" strokeWidth={1.7} /> {i.label}
          </Link>
        )
      })}
    </nav>
  )
}
