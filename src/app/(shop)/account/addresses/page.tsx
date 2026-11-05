import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth"
import { AddressBook } from "@/components/account/address-book"

export const metadata = { title: "Addresses" }

export default async function AddressesPage() {
  const viewer = await requireUser("/account/addresses")
  const { data } = await (await createClient()).from("addresses").select("*").eq("user_id", viewer.id).order("is_default", { ascending: false }).order("created_at")
  return <AddressBook addresses={data ?? []} />
}
