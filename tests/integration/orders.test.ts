import { afterAll, describe, expect, it } from "vitest"
import { admin, cleanup, makeArtwork, makeCoupon, orderPayload, placeOrder } from "./helpers"

describe("order engine", () => {
  afterAll(cleanup)

  it("sells a one-of-a-kind original exactly once under concurrent checkouts", async () => {
    const id = await makeArtwork({ stock: 1, pricePaise: 5_000_000 })
    const attempts = await Promise.all(Array.from({ length: 6 }, (_, i) => placeOrder(orderPayload({ artworkId: id, unitPricePaise: 5_000_000, email: `race${i}@test.local` }))))
    const ok = attempts.filter((a) => !a.error)
    const failed = attempts.filter((a) => a.error)
    expect(ok).toHaveLength(1)
    expect(failed.every((f) => /OUT_OF_STOCK/.test(f.error!.message))).toBe(true)
    const { data } = await admin.from("artworks").select("stock_quantity").eq("id", id).single()
    expect(data!.stock_quantity).toBe(0)
  })

  it("is idempotent for a repeated submission", async () => {
    const id = await makeArtwork({ stock: 10, edition: "open_edition", pricePaise: 200_000 })
    const key = crypto.randomUUID()
    const a = await placeOrder(orderPayload({ artworkId: id, unitPricePaise: 200_000, key }))
    const b = await placeOrder(orderPayload({ artworkId: id, unitPricePaise: 200_000, key }))
    expect((b.data as { duplicate: boolean }).duplicate).toBe(true)
    expect((b.data as { order_id: string }).order_id).toBe((a.data as { order_id: string }).order_id)
    const { data } = await admin.from("artworks").select("stock_quantity").eq("id", id).single()
    expect(data!.stock_quantity).toBe(9)
  })

  it("refuses stale prices and unpublished works", async () => {
    const id = await makeArtwork({ stock: 3, edition: "open_edition", pricePaise: 400_000 })
    const stale = await placeOrder(orderPayload({ artworkId: id, unitPricePaise: 100 }))
    expect(stale.error?.message).toMatch(/PRICE_CHANGED/)
    await admin.from("artworks").update({ status: "unpublished" }).eq("id", id)
    const hidden = await placeOrder(orderPayload({ artworkId: id, unitPricePaise: 400_000 }))
    expect(hidden.error?.message).toMatch(/UNAVAILABLE/)
  })

  it("enforces coupon usage limits under lock and releases them on expiry", async () => {
    const id = await makeArtwork({ stock: 10, edition: "open_edition", pricePaise: 300_000 })
    const coupon = await makeCoupon({ usage_limit: 1 })
    const first = await placeOrder(orderPayload({ artworkId: id, unitPricePaise: 300_000, couponId: coupon.id, discountPaise: 10_000 }))
    expect(first.error).toBeNull()
    const second = await placeOrder(orderPayload({ artworkId: id, unitPricePaise: 300_000, couponId: coupon.id, discountPaise: 10_000 }))
    expect(second.error?.message).toMatch(/COUPON_EXHAUSTED/)

    // Lapse the reservation and expire it: stock and coupon come back
    const orderId = (first.data as { order_id: string }).order_id
    await admin.from("orders").update({ reservation_expires_at: new Date(Date.now() - 60_000).toISOString() }).eq("id", orderId)
    const { data: expired } = await admin.rpc("expire_pending_orders")
    expect(expired).toBeGreaterThanOrEqual(1)
    const { data: o } = await admin.from("orders").select("status").eq("id", orderId).single()
    expect(o!.status).toBe("expired")
    const { data: c } = await admin.from("coupons").select("used_count").eq("id", coupon.id).single()
    expect(c!.used_count).toBe(0)
    const { data: art } = await admin.from("artworks").select("stock_quantity").eq("id", id).single()
    expect(art!.stock_quantity).toBe(10)
  })

  it("confirms a payment once, even when the webhook and redirect both arrive", async () => {
    const id = await makeArtwork({ stock: 4, edition: "open_edition", pricePaise: 250_000 })
    const placed = await placeOrder(orderPayload({ artworkId: id, unitPricePaise: 250_000 }))
    const orderId = (placed.data as { order_id: string }).order_id
    await admin.from("payments").insert({ order_id: orderId, provider: "test", provider_order_id: `it_${orderId}`, amount_paise: 250_000, status: "created" })
    const args = { p_order_id: orderId, p_provider: "test" as const, p_provider_order_id: `it_${orderId}`, p_provider_payment_id: `itpay_${orderId}`, p_amount_paise: 250_000 }
    const [a, b] = await Promise.all([admin.rpc("confirm_order_payment", args), admin.rpc("confirm_order_payment", args)])
    expect([a.data, b.data].sort()).toEqual(["already_processed", "confirmed"])
    const { data: o } = await admin.from("orders").select("status, payment_status").eq("id", orderId).single()
    expect(o).toEqual({ status: "confirmed", payment_status: "paid" })
    const { data: art } = await admin.from("artworks").select("sales_count").eq("id", id).single()
    expect(art!.sales_count).toBe(1)
  })

  it("flags late payments for refund when the work has since sold", async () => {
    const id = await makeArtwork({ stock: 1, pricePaise: 900_000 })
    const placed = await placeOrder(orderPayload({ artworkId: id, unitPricePaise: 900_000 }))
    const orderId = (placed.data as { order_id: string }).order_id
    await admin.from("orders").update({ reservation_expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", orderId)
    await admin.rpc("expire_pending_orders")
    const rival = await placeOrder(orderPayload({ artworkId: id, unitPricePaise: 900_000, email: "rival@test.local" }))
    expect(rival.error).toBeNull()
    await admin.from("payments").insert({ order_id: orderId, provider: "test", provider_order_id: `late_${orderId}`, amount_paise: 900_000, status: "created" })
    const res = await admin.rpc("confirm_order_payment", { p_order_id: orderId, p_provider: "test", p_provider_order_id: `late_${orderId}`, p_provider_payment_id: `latepay_${orderId}`, p_amount_paise: 900_000 })
    expect(res.data).toBe("needs_refund")
    const { data: o } = await admin.from("orders").select("needs_attention, payment_status").eq("id", orderId).single()
    expect(o).toEqual({ needs_attention: true, payment_status: "paid" })
  })

  it("only allows forward fulfilment transitions and restocks on cancellation", async () => {
    const id = await makeArtwork({ stock: 2, edition: "open_edition", pricePaise: 150_000 })
    const placed = await placeOrder(orderPayload({ artworkId: id, unitPricePaise: 150_000, method: "cod" }))
    const orderId = (placed.data as { order_id: string }).order_id
    const back = await admin.rpc("update_order_status", { p_order_id: orderId, p_status: "delivered", p_note: "skip", p_actor: null as unknown as string })
    expect(back.error?.message).toMatch(/INVALID_TRANSITION/)
    const cancel = await admin.rpc("cancel_order", { p_order_id: orderId, p_reason: "test", p_actor: null as unknown as string, p_by_customer: true })
    expect(cancel.error).toBeNull()
    const { data: art } = await admin.from("artworks").select("stock_quantity").eq("id", id).single()
    expect(art!.stock_quantity).toBe(2)
  })
})
