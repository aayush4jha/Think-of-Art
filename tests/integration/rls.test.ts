import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { admin, anon, cleanup, makeArtwork, makeUser, orderPayload, placeOrder } from "./helpers"

describe("Row Level Security", () => {
  let alice: Awaited<ReturnType<typeof makeUser>>
  let bob: Awaited<ReturnType<typeof makeUser>>
  let draftId: string
  let publishedId: string
  let aliceOrderId: string

  beforeAll(async () => {
    alice = await makeUser("alice")
    bob = await makeUser("bob")
    draftId = await makeArtwork({ status: "draft" })
    publishedId = await makeArtwork({ stock: 5, edition: "open_edition", pricePaise: 300_000 })
    const res = await placeOrder(orderPayload({ artworkId: publishedId, unitPricePaise: 300_000, userId: alice.id, email: alice.email }))
    aliceOrderId = (res.data as { order_id: string }).order_id
    await admin.from("addresses").insert({ user_id: alice.id, full_name: "Alice", phone: "9876543210", line1: "1 Road", city: "Pune", state: "Maharashtra", postal_code: "411001" })
  })
  afterAll(cleanup)

  it("hides drafts from the public but shows published work", async () => {
    const { data: drafts } = await anon().from("artworks").select("id").eq("id", draftId)
    expect(drafts).toEqual([])
    const { data: pub } = await anon().from("artworks").select("id").eq("id", publishedId)
    expect(pub).toHaveLength(1)
  })

  it("keeps orders, items, payments and addresses private to their owner", async () => {
    const own = await alice.client.from("orders").select("id").eq("id", aliceOrderId)
    expect(own.data).toHaveLength(1)
    for (const table of ["orders", "addresses"] as const) {
      const { data } = await bob.client.from(table).select("id").eq("user_id", alice.id)
      expect(data, table).toEqual([])
    }
    const { data: items } = await bob.client.from("order_items").select("id").eq("order_id", aliceOrderId)
    expect(items).toEqual([])
    const { data: anonOrders } = await anon().from("orders").select("id")
    expect(anonOrders).toEqual([])
  })

  it("never lets customers write orders or payment records", async () => {
    const ins = await alice.client.from("payments").insert({ order_id: aliceOrderId, provider: "test", amount_paise: 1, status: "captured" })
    expect(ins.error).not.toBeNull()
    const upd = await alice.client.from("orders").update({ payment_status: "paid", total_paise: 1 }).eq("id", aliceOrderId).select("id")
    expect(upd.data ?? []).toEqual([])
    const { data: after } = await admin.from("orders").select("payment_status, total_paise").eq("id", aliceOrderId).single()
    expect(after!.payment_status).toBe("unpaid")
    expect(after!.total_paise).toBe(300_000)
    const rpc = await alice.client.rpc("place_order", { p: orderPayload({ artworkId: publishedId, unitPricePaise: 1 }) })
    expect(rpc.error).not.toBeNull()
    const confirm = await alice.client.rpc("confirm_order_payment", { p_order_id: aliceOrderId, p_provider: "test", p_provider_order_id: "x", p_provider_payment_id: "y", p_amount_paise: 1 })
    expect(confirm.error).not.toBeNull()
  })

  it("blocks privilege escalation through profiles and roles", async () => {
    const blocked = await alice.client.from("profiles").update({ is_blocked: true }).eq("id", alice.id)
    expect(blocked.error?.message).toMatch(/FORBIDDEN|staff/)
    const ok = await alice.client.from("profiles").update({ full_name: "Alice Renamed" }).eq("id", alice.id)
    expect(ok.error).toBeNull()
    const role = await alice.client.from("user_roles").insert({ user_id: alice.id, role: "admin" })
    expect(role.error).not.toBeNull()
    const { data: isAdmin } = await alice.client.rpc("is_admin")
    expect(isAdmin).toBe(false)
  })

  it("restricts coupons, private settings and admin reports to staff", async () => {
    const { data: coupons } = await alice.client.from("coupons").select("id")
    expect(coupons).toEqual([])
    const { data: settings } = await anon().from("platform_settings").select("key")
    const keys = (settings ?? []).map((s) => s.key)
    expect(keys).toContain("general")
    expect(keys).not.toContain("marketplace")
    expect(keys).not.toContain("email")
    const report = await alice.client.rpc("admin_overview", { p_from: new Date(0).toISOString(), p_to: new Date().toISOString() })
    expect(report.error?.message).toMatch(/FORBIDDEN/)
  })
})
