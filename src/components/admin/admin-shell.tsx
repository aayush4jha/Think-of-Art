"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { ExternalLink, Menu } from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Wordmark } from "@/components/brand/logo"
import { cn } from "@/lib/utils"
import { ADMIN_NAV } from "./nav"

function NavList({ isAdmin, isStaff, onNavigate }: { isAdmin: boolean; isStaff: boolean; onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Admin" className="space-y-6">
      {ADMIN_NAV.map((g) => {
        const items = g.items.filter((i) => (isStaff ? !i.adminOnly || isAdmin : i.advisorVisible))
        if (items.length === 0) return null
        return (
          <div key={g.group}>
            <p className="mb-1.5 px-3 text-[10.5px] font-medium tracking-[0.16em] text-stone uppercase">{g.group}</p>
            <ul className="space-y-0.5">
              {items.map((i) => {
                const active = i.href === "/admin" ? pathname === "/admin" : pathname.startsWith(i.href)
                return (
                  <li key={i.href}>
                    <Link href={i.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-2.5 px-3 py-2 text-[13.5px]", active ? "bg-ink text-paper" : "text-ink/80 hover:bg-sidebar-accent hover:text-ink")}>
                      <i.icon className="size-4" strokeWidth={1.7} /> {i.label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

/** Admin chrome: sidebar navigation (role-filtered) and a slim top bar. */
export function AdminShell({ children, isAdmin, isStaff, userName, topRight }: { children: React.ReactNode; isAdmin: boolean; isStaff: boolean; userName: string; topRight?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex min-h-dvh bg-sidebar/40">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto border-r border-sidebar-border bg-sidebar px-3 py-5 lg:block">
        <Link href="/admin" className="mb-7 block px-3"><Wordmark className="text-2xl" /><span className="mt-1 block text-[10.5px] tracking-[0.16em] text-stone uppercase">Admin</span></Link>
        <NavList isAdmin={isAdmin} isStaff={isStaff} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-hairline bg-paper/95 px-4 backdrop-blur sm:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="grid size-9 place-items-center lg:hidden" aria-label="Open admin menu"><Menu className="size-5" /></SheetTrigger>
            <SheetContent side="left" className="w-72 overflow-y-auto bg-sidebar p-3">
              <SheetHeader><SheetTitle><Wordmark className="text-2xl" /></SheetTitle></SheetHeader>
              <NavList isAdmin={isAdmin} isStaff={isStaff} onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
          <div className="ml-auto flex items-center gap-4 text-sm">
            {topRight}
            <Link href="/" target="_blank" className="hidden items-center gap-1.5 text-stone hover:text-ink sm:inline-flex">View store <ExternalLink className="size-3.5" /></Link>
            <span className="hidden text-stone md:inline">{userName}</span>
          </div>
        </header>
        <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}
