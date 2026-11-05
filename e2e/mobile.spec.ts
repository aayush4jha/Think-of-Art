import { expect, test } from "@playwright/test"

test("mobile navigation and filters work", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Open menu" }).click()
  await page.getByRole("button", { name: "Shop by category" }).click()
  await page.getByRole("link", { name: "Paintings" }).first().click()
  await expect(page).toHaveURL(/\/art\/paintings/)
  await page.getByRole("button", { name: /Filters/ }).click()
  await expect(page.getByRole("dialog", { name: "Filters" })).toBeVisible()
  const width = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(width).toBeLessThanOrEqual(1)
})
