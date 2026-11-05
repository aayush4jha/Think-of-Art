import { expect, test } from "@playwright/test"
import { gotoReady } from "./helpers"

test("homepage presents the collection", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Explore by category" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible()
})

test("filters update the URL and the results", async ({ page }) => {
  await gotoReady(page, "/art")
  const count = page.getByText(/\d+ artworks?$/).first()
  const before = await count.textContent()
  await page.getByRole("checkbox", { name: "Original" }).first().click()
  await expect(page).toHaveURL(/edition=original/)
  await expect(page.getByRole("button", { name: /Remove filter Original/ })).toBeVisible()
  await expect(count).not.toHaveText(before ?? "")
  await page.getByRole("combobox", { name: "Sort" }).click()
  await page.getByRole("option", { name: "Price: low to high" }).click()
  await expect(page).toHaveURL(/sort=price_asc/)
  await page.getByRole("button", { name: "Clear all" }).click()
  await expect(page).not.toHaveURL(/edition=/)
})

test("search autocomplete suggests artworks", async ({ page }) => {
  await gotoReady(page, "/")
  const box = page.getByRole("combobox", { name: "Search" }).first()
  await box.fill("mon")
  await expect(page.getByRole("listbox")).toBeVisible()
  await expect(page.getByRole("option").first()).toBeVisible()
  await box.press("Enter")
  await expect(page).toHaveURL(/\/search\?q=mon/)
  await expect(page.getByRole("heading", { name: /Results for/ })).toBeVisible()
})

test("artwork page shows details, gallery and purchase actions", async ({ page }) => {
  await page.goto("/art?edition=open_edition&available=1")
  await page.locator("article h3 a").first().click()
  await expect(page).toHaveURL(/\/artwork\//)
  await expect(page.getByRole("button", { name: "Add to cart" }).first()).toBeVisible()
  await expect(page.getByText("Certificate of authenticity").first()).toBeVisible()
  await expect(page.getByRole("tablist", { name: "Artwork views" })).toBeVisible()
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents()
  expect(ld.some((t) => t.includes('"@type":"Product"'))).toBe(true)
})
