import { expect, test } from "@playwright/test"
import { authState, gotoReady } from "./helpers"

test.use({ storageState: authState("customer") })

test("customer sees orders with tracking", async ({ page }) => {
  await page.goto("/account/orders")
  await page.getByRole("link", { name: "Details" }).first().click()
  await expect(page.getByRole("heading", { name: /Order TOA/ })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Tracking" })).toBeVisible()
})

test("customer manages addresses", async ({ page }) => {
  await gotoReady(page, "/account/addresses")
  await page.getByRole("button", { name: "Add address" }).click()
  await page.fill("#ad-label", "Studio")
  await page.fill("#ad-fullName", "Diya K")
  await page.fill("#ad-phone", "9876500000")
  await page.fill("#ad-postalCode", "560038")
  await page.fill("#ad-line1", "88 Test Street")
  await page.fill("#ad-city", "Bengaluru")
  await page.selectOption("#ad-state", "Karnataka")
  await page.getByRole("button", { name: "Save address" }).click()
  await expect(page.getByText("88 Test Street")).toBeVisible()
  const card = page.locator("li", { hasText: "88 Test Street" })
  await card.getByRole("button", { name: "Remove" }).click()
  await expect(page.getByText("88 Test Street")).toHaveCount(0)
})

test("wishlist toggles from an artwork card", async ({ page }) => {
  await gotoReady(page, "/art?edition=open_edition")
  const heart = page.locator("article").first().getByRole("button", { name: /wishlist/ })
  const label = await heart.getAttribute("aria-label")
  await heart.click()
  await expect(heart).not.toHaveAttribute("aria-label", label!)
  await heart.click()
  await expect(heart).toHaveAttribute("aria-label", label!)
})
