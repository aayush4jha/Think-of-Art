import Link from "next/link"
import { LifeBuoy, Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { StatusBadge } from "@/components/admin/ui"
import { EmptyState } from "@/components/common/empty-state"
import { Button } from "@/components/ui/button"
import { formatDateTime } from "@/lib/format"

export const metadata = { title: "Support" }

export default async function SupportPage() {
  const viewer = await requireUser("/account/support")
  const { data } = await (await createClient()).from("support_tickets").select("id, subject, status, category, last_message_at").eq("user_id", viewer.id).order("last_message_at", { ascending: false })
  return (
    <div>
      <div className="flex items-end justify-between">
        <h1 className="display-md">Support</h1>
        <Button asChild><Link href="/account/support/new"><Plus /> New request</Link></Button>
      </div>
      {!data?.length ? <EmptyState icon={LifeBuoy} title="No support requests" description="Questions about an order, a return or an artwork? We're here to help." /> : (
        <ul className="mt-8 divide-y divide-hairline border-y border-hairline">
          {data.map((t) => (
            <li key={t.id}><Link href={`/account/support/${t.id}`} className="flex items-center gap-4 py-4 hover:bg-muted/40">
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{t.subject}</span><span className="text-xs text-stone capitalize">{t.category} · {formatDateTime(t.last_message_at)}</span></span>
              <StatusBadge status={t.status} label={t.status === "awaiting_customer" ? "Awaiting your reply" : undefined} />
            </Link></li>
          ))}
        </ul>
      )}
    </div>
  )
}
