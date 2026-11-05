import { expect, test } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { authState, db } from "./helpers"

test.use({ storageState: authState("admin") })

test("dashboard shows KPIs and the sales chart", async ({ page }) => {
  await page.goto("/admin")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.getByText(/Revenue/).first()).toBeVisible()
  await expect(page.locator("svg.recharts-surface, [data-slot=chart] svg").first()).toBeVisible()
})

test("staff fulfil an order: confirmed → processing → shipped", async ({ page }) => {
  const { data: art } = await db.from("artworks").select("id, price_paise, sale_price_paise").eq("status", "published").neq("edition_type", "original").gt("stock_quantity", 3).limit(1).single()
  const price = art!.sale_price_paise ?? art!.price_paise
  const address = { full_name: "Fulfil Test", phone: "+919876543210", line1: "1 Road", city: "Mumbai", state: "Maharashtra", postal_code: "400054", country: "IN" }
  const { data: placed, error } = await db.rpc("place_order", {
    p: {
      user_id: null, email: "fulfil@example.com", phone: "+919876543210", customer_name: "Fulfil Test", shipping_address: address, billing_address: address,
      delivery_method: "standard", payment_method: "cod", idempotency_key: randomUUID(), subtotal_paise: price, discount_paise: 0, shipping_paise: 0, cod_fee_paise: 0,
      tax_paise: 0, total_paise: price, prices_include_tax: true, tax_breakdown: {}, reservation_minutes: 30,
      items: [{ artwork_id: art!.id, quantity: 1, unit_price_paise: price, line_subtotal_paise: price, discount_paise: 0, tax_paise: 0, tax_rate_percent: 0 }],
    },
  })
  expect(error).toBeNull()
  const orderId = (placed as { order_id: string }).order_id

  await page.goto(`/admin/orders/${orderId}`)
  await page.selectOption("#st-status", "processing")
  await page.getByRole("button", { name: "Update status" }).click()
  await expect.poll(async () => (await db.from("orders").select("status").eq("id", orderId).single()).data?.status).toBe("processing")

  await page.reload()
  await page.selectOption("#st-status", "shipped")
  await page.getByRole("button", { name: "Update status" }).click()
  await expect.poll(async () => (await db.from("orders").select("status").eq("id", orderId).single()).data?.status).toBe("shipped")
})

test("admin publishes a draft artwork from the editor", async ({ page }) => {
  const { data: cat } = await db.from("categories").select("id").eq("slug", "paintings").single()
  const slug = `e2e-draft-${randomUUID().slice(0, 8)}`
  const { data: art } = await db.from("artworks").insert({ slug, title: "E2E Draft Piece", category_id: cat!.id, price_paise: 2_500_000, width_cm: 60, height_cm: 80, status: "draft" }).select("id").single()
  const { data: img } = await db.from("artwork_images").select("url").limit(1).single()
  await db.from("artwork_images").insert({ artwork_id: art!.id, url: img!.url, is_primary: true, sort_order: 0 })

  await page.goto(`/admin/artworks/${art!.id}`)
  await page.waitForLoadState("networkidle")
  await page.selectOption("#aw-status", "published")
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await expect.poll(async () => (await db.from("artworks").select("status, published_at").eq("id", art!.id).single()).data?.status).toBe("published")

  const res = await page.goto(`/artwork/${slug}`)
  expect(res?.status()).toBe(200)
  await db.from("artworks").delete().eq("id", art!.id)
})
