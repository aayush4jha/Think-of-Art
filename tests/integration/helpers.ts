import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { randomUUID } from "node:crypto"
import type { Database } from "@/types/database"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("Integration tests must run against the local Supabase stack")

export type DB = SupabaseClient<Database>
export const admin: DB = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
export const anon = (): DB => createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })

const created = { users: [] as string[], artworks: [] as string[], orders: [] as string[], coupons: [] as string[] }

export async function makeUser(prefix = "user") {
  const email = `it-${prefix}-${randomUUID().slice(0, 8)}@test.local`
  const password = "Testpass123"
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `IT ${prefix}` } })
  if (error) throw error
  created.users.push(data.user.id)
  const client = anon()
  const { error: signInErr } = await client.auth.signInWithPassword({ email, password })
  if (signInErr) throw signInErr
  return { id: data.user.id, email, client }
}

export async function anyCategoryId() {
  const { data } = await admin.from("categories").select("id").eq("slug", "paintings").single()
  return data!.id
}

export async function makeArtwork(opts: { stock?: number; pricePaise?: number; edition?: "original" | "limited_edition" | "open_edition"; status?: "published" | "draft" }) {
  const { data, error } = await admin.from("artworks").insert({
    slug: `it-art-${randomUUID().slice(0, 8)}`,
    title: "IT Artwork",
    category_id: await anyCategoryId(),
    price_paise: opts.pricePaise ?? 1_000_000,
    edition_type: opts.edition ?? "original",
    edition_size: opts.edition === "limited_edition" ? 10 : null,
    width_cm: 50,
    height_cm: 70,
    stock_quantity: opts.stock ?? 1,
    max_per_order: opts.edition === "original" || !opts.edition ? 1 : 5,
    status: opts.status ?? "published",
    published_at: new Date().toISOString(),
  }).select("id").single()
  if (error) throw error
  created.artworks.push(data.id)
  return data.id
}

export async function makeCoupon(fields: Partial<Database["public"]["Tables"]["coupons"]["Insert"]> = {}) {
  const { data, error } = await admin.from("coupons").insert({ code: `IT${randomUUID().slice(0, 6).toUpperCase()}`, discount_type: "fixed", discount_value: 10_000, ...fields }).select("*").single()
  if (error) throw error
  created.coupons.push(data.id)
  return data
}

/** Minimal place_order payload for one line (amounts are what the server would compute). */
export function orderPayload(o: { artworkId: string; unitPricePaise: number; quantity?: number; userId?: string | null; email?: string; method?: "test" | "cod"; couponId?: string | null; discountPaise?: number; key?: string }) {
  const qty = o.quantity ?? 1
  const subtotal = o.unitPricePaise * qty
  const discount = o.discountPaise ?? 0
  const address = { full_name: "IT Buyer", phone: "+919876543210", line1: "1 Test Road", city: "Mumbai", state: "Maharashtra", postal_code: "400054", country: "IN" }
  return {
    user_id: o.userId ?? null, email: o.email ?? "it-buyer@test.local", phone: "+919876543210", customer_name: "IT Buyer",
    shipping_address: address, billing_address: address, delivery_method: "standard", payment_method: o.method ?? "test",
    idempotency_key: o.key ?? randomUUID(), coupon_id: o.couponId ?? null,
    subtotal_paise: subtotal, discount_paise: discount, shipping_paise: 0, cod_fee_paise: 0, tax_paise: 0, total_paise: subtotal - discount,
    prices_include_tax: true, tax_breakdown: {}, reservation_minutes: 30,
    items: [{ artwork_id: o.artworkId, quantity: qty, unit_price_paise: o.unitPricePaise, line_subtotal_paise: subtotal, discount_paise: discount, tax_paise: 0, tax_rate_percent: 0 }],
  }
}

export async function placeOrder(p: ReturnType<typeof orderPayload>) {
  const res = await admin.rpc("place_order", { p })
  const id = (res.data as { order_id?: string } | null)?.order_id
  if (id) created.orders.push(id)
  return res
}

export async function cleanup() {
  if (created.orders.length) {
    await admin.from("payments").delete().in("order_id", created.orders)
    await admin.from("refunds").delete().in("order_id", created.orders)
    await admin.from("orders").delete().in("id", created.orders)
  }
  if (created.coupons.length) await admin.from("coupons").delete().in("id", created.coupons)
  if (created.artworks.length) await admin.from("artworks").delete().in("id", created.artworks)
  for (const id of created.users) await admin.auth.admin.deleteUser(id)
  for (const k of Object.keys(created) as (keyof typeof created)[]) created[k] = []
}
