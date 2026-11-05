"use client"

import Link from "next/link"
import { useTransition } from "react"
import { Button } from "@/components/ui/button"
import { useViewer } from "@/components/providers/viewer-provider"
import { markNotificationsRead } from "@/server/actions/engagement"
import { cn } from "@/lib/utils"

type N = { id: string; title: string; body: string | null; link: string | null; read_at: string | null; created_label: string }

export function NotificationList({ items }: { items: N[] }) {
  const [pending, start] = useTransition()
  const viewer = useViewer()
  const unread = items.filter((i) => !i.read_at).map((i) => i.id)
  return (
    <div>
      <div className="flex items-end justify-between">
        <h1 className="display-md">Notifications</h1>
        {unread.length > 0 && <Button variant="outline" size="sm" disabled={pending} onClick={() => start(async () => { await markNotificationsRead(); void viewer.refresh() })}>Mark all read</Button>}
      </div>
      {items.length === 0 ? <p className="mt-8 text-sm text-stone">You’re all caught up.</p> : (
        <ul className="mt-8 divide-y divide-hairline border-y border-hairline">
          {items.map((n) => {
            const content = (
              <div className={cn("flex gap-3 py-4", !n.read_at && "font-medium")}>
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-vermilion")} aria-hidden />
                <div className="min-w-0 flex-1"><p className="text-sm">{n.title}</p>{n.body && <p className="text-sm font-normal text-stone">{n.body}</p>}</div>
                <span className="shrink-0 text-xs font-normal text-stone">{n.created_label}</span>
              </div>
            )
            return <li key={n.id}>{n.link ? <Link href={n.link} onClick={() => !n.read_at && void markNotificationsRead([n.id])} className="block hover:bg-muted/40">{content}</Link> : content}</li>
          })}
        </ul>
      )}
    </div>
  )
}
