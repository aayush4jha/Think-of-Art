import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { requireStaffPage } from "@/server/auth"
import { PageHeader, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { ActionButton } from "@/components/admin/sales/action-button"
import { TicketReplyForm } from "@/components/admin/sales/ops-forms"
import { replyToTicket, setTicketStatus } from "@/server/actions/admin/support"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Support ticket" }

export default function TicketPage(props: PageProps<"/admin/support/[id]">) {
  return <Suspense fallback={<AdminSkeleton />}><Ticket {...props} /></Suspense>
}

async function Ticket({ params }: PageProps<"/admin/support/[id]">) {
  await requireStaffPage()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const { data: t } = await supabase.from("support_tickets").select("*, support_messages(id, body, is_staff, author_id, created_at), order:orders(id, order_number)").eq("id", id).maybeSingle()
  if (!t) notFound()
  const authorIds = [...new Set([t.user_id, ...t.support_messages.map((m) => m.author_id).filter((x): x is string => Boolean(x))])]
  const { data: people } = await supabase.from("profiles").select("id, full_name, email").in("id", authorIds)
  const name = (uid: string | null) => people?.find((p) => p.id === uid)?.full_name ?? people?.find((p) => p.id === uid)?.email ?? "—"
  const customer = people?.find((p) => p.id === t.user_id)
  const messages = [...t.support_messages].sort((a, b) => a.created_at.localeCompare(b.created_at))
  return (
    <>
      <PageHeader
        back={{ href: "/admin/support", label: "Support tickets" }}
        title={t.subject}
        description={<>{customer?.full_name} · {customer?.email} · <Link href={`/admin/customers/${t.user_id}`} className="underline">profile</Link>{t.order && <> · <Link href={`/admin/orders/${t.order.id}`} className="underline">order {t.order.order_number}</Link></>}</>}
        actions={
          <>
            <StatusBadge status={t.status} className="h-9 px-3" />
            {t.status !== "resolved" && t.status !== "closed" && <ActionButton action={setTicketStatus.bind(null, t.id, "resolved")} label="Resolve" />}
            {t.status !== "closed" ? <ActionButton action={setTicketStatus.bind(null, t.id, "closed")} label="Close" /> : <ActionButton action={setTicketStatus.bind(null, t.id, "open")} label="Reopen" />}
          </>
        }
      />
      <div className="max-w-3xl space-y-3">
        {messages.map((m) => (
          <div key={m.id} className={cn("border p-4", m.is_staff ? "ml-8 border-ink/20 bg-wall/50" : "mr-8 border-hairline bg-white")}>
            <p className="mb-1 text-xs text-stone">{m.is_staff ? `${name(m.author_id)} (team)` : name(m.author_id)} · {formatDateTime(m.created_at)}</p>
            <p className="text-sm whitespace-pre-line">{m.body}</p>
          </div>
        ))}
        {t.status !== "closed" && (
          <section className="mt-5 border border-hairline bg-white p-5">
            <TicketReplyForm action={replyToTicket.bind(null, t.id)} />
          </section>
        )}
      </div>
    </>
  )
}
