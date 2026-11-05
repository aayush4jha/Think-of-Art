import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { NewTicketForm } from "@/components/account/support-forms"

export const metadata = { title: "New support request" }

export default async function NewTicketPage({ searchParams }: PageProps<"/account/support/new">) {
  const viewer = await requireUser("/account/support/new")
  const sp = await searchParams
  const { data: orders } = await (await createClient()).from("orders").select("id, order_number").eq("user_id", viewer.id).order("placed_at", { ascending: false }).limit(30)
  const defaultOrder = typeof sp.order === "string" && orders?.some((o) => o.id === sp.order) ? sp.order : undefined
  return (
    <div className="max-w-2xl">
      <h1 className="display-md">How can we help?</h1>
      <p className="mt-2 text-sm text-stone">We usually reply within one working day.</p>
      <div className="mt-8"><NewTicketForm orders={orders ?? []} defaultOrder={defaultOrder} /></div>
    </div>
  )
}
