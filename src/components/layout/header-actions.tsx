"use client"

import Link from "next/link"
import { Bell, Heart, LayoutDashboard, LogOut, Package, ShoppingBag, User } from "lucide-react"
import { useViewer } from "@/components/providers/viewer-provider"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { signOut } from "@/server/actions/auth"

function CountBadge({ n }: { n: number }) {
  if (n <= 0) return null
  return (
    <span className="absolute -top-0.5 -right-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-vermilion px-1 text-[10px] leading-none font-semibold text-white tabular-nums">
      {n > 99 ? "99+" : n}
    </span>
  )
}

const iconBtn = "relative grid size-10 place-items-center text-ink/85 transition-colors hover:text-ink"

export function HeaderActions() {
  const v = useViewer()
  const user = v.user

  return (
    <div className="flex items-center gap-0.5">
      {user ? (
        <DropdownMenu>
          <DropdownMenuTrigger className={iconBtn} aria-label="Account menu">
            <User className="size-[19px]" strokeWidth={1.6} />
            {v.unreadNotifications > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-vermilion" aria-hidden />}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 rounded-[2px]">
            <DropdownMenuLabel className="font-normal">
              <p className="truncate text-sm font-medium">{user.name ?? "Your account"}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link href="/account"><User /> My account</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link href="/account/orders"><Package /> Orders</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link href="/wishlist"><Heart /> Wishlist</Link></DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/account/notifications"><Bell /> Notifications{v.unreadNotifications > 0 && <span className="ml-auto text-xs text-vermilion">{v.unreadNotifications}</span>}</Link>
            </DropdownMenuItem>
            {(user.isStaff || user.isAdvisor) && <DropdownMenuSeparator />}
            {(user.isStaff || user.isAdvisor) && <DropdownMenuItem asChild><Link href="/admin"><LayoutDashboard /> Admin dashboard</Link></DropdownMenuItem>}
            <DropdownMenuSeparator />
            <form action={signOut}>
              <DropdownMenuItem asChild>
                <button type="submit" className="w-full"><LogOut /> Sign out</button>
              </DropdownMenuItem>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Link href="/login" className="flex h-10 items-center gap-2 px-2 text-[13px] text-ink/85 hover:text-ink" aria-label="Sign in">
          <User className="size-[19px]" strokeWidth={1.6} />
          <span className="hidden xl:inline">Sign in</span>
        </Link>
      )}
      <Link href="/wishlist" className={iconBtn} aria-label={`Wishlist (${v.wishlistIds.length})`}>
        <Heart className="size-[19px]" strokeWidth={1.6} />
        <CountBadge n={v.wishlistIds.length} />
      </Link>
      <Link href="/cart" className={iconBtn} aria-label={`Cart (${v.cartCount} items)`}>
        <ShoppingBag className="size-[19px]" strokeWidth={1.6} />
        <CountBadge n={v.cartCount} />
      </Link>
    </div>
  )
}
