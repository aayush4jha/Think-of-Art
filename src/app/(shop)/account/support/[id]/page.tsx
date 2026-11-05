import Link from "next/link"
import { notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { StatusBadge } from "@/components/admin/ui"
import { TicketReply } from "@/components/account/support-forms"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

export const metadata = { title: "Support request" }

export default async function TicketPage({ params }: PageProps<"/account/support/[id]">) {
  const { id } = await params
  const viewer = await requireUser(`/account/support/${id}`)
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const { data: t } = await (await createClient()).from("support_tickets").select("*, support_messages(id, body, is_staff, created_at), order:orders(id, order_number)").eq("id", id).eq("user_id", viewer.id).maybeSingle()
  if (!t) notFound()
  const messages = [...t.support_messages].sort((a, b) => a.created_at.localeCompare(b.created_at))
  return (
    <div className="max-w-3xl">
      <Link href="/account/support" className="text-xs text-stone hover:text-ink">← Support</Link>
      <h1 className="display-md mt-2">{t.subject}</h1>
      <p className="mt-2 flex items-center gap-3 text-sm text-stone"><StatusBadge status={t.status} />{t.order && <Link href={`/account/orders/${t.order.id}`} className="link-underline">Order {t.order.order_number}</Link>}</p>
      <ol className="mt-8 space-y-4">
        {messages.map((m) => (
          <li key={m.id} className={cn("max-w-[85%] border p-4 text-sm", m.is_staff ? "border-hairline bg-white" : "ml-auto border-ink/15 bg-wall/60")}>
            <p className="mb-1 text-xs text-stone">{m.is_staff ? "Think Of Art support" : "You"} · {formatDateTime(m.created_at)}</p>
            <p className="whitespace-pre-line">{m.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-8"><TicketReply ticketId={t.id} closed={t.status === "closed"} /></div>
    </div>
  )
}
