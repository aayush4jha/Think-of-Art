import { expect, test } from "@playwright/test"
import { authState } from "./helpers"

const MAILPIT = "http://127.0.0.1:55424"

test("sign up, verify email from the inbox and land in the account", async ({ page, request }) => {
  const email = `e2e-signup-${Date.now()}@example.com`
  await page.goto("/register")
  await page.fill("#fullName", "New Collector")
  await page.fill("#email", email)
  await page.fill("#password", "Collector2026")
  await page.locator('button[role="checkbox"]').last().click()
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible()

  let link: string | undefined
  for (let i = 0; i < 20 && !link; i++) {
    const res = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    const { messages } = (await res.json()) as { messages: { ID: string }[] }
    if (messages?.[0]) {
      const msg = await (await request.get(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()
      link = (msg.HTML as string).match(/href="([^"]+)"/g)?.map((h) => h.slice(6, -1).replace(/&amp;/g, "&")).find((h) => /verify|confirm/.test(h))
    }
    if (!link) await page.waitForTimeout(500)
  }
  expect(link, "verification email").toBeTruthy()
  await page.goto(link!)
  await page.waitForURL(/\/account/)
  await expect(page.getByRole("heading", { name: /Hello, New/ })).toBeVisible()
})

test("wrong password is rejected without revealing whether the account exists", async ({ page }) => {
  await page.goto("/login")
  await page.fill("#email", "aarav.mehta@example.com")
  await page.fill("#password", "wrong-password-1")
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page.getByText("Incorrect email or password.")).toBeVisible()
})

test("protected areas redirect signed-out visitors to login", async ({ page }) => {
  await page.goto("/account/orders")
  await expect(page).toHaveURL(/\/login\?next=%2Faccount%2Forders/)
})

test.describe("as a customer", () => {
  test.use({ storageState: authState("customer") })
  test("the admin panel is hidden (404)", async ({ page }) => {
    const res = await page.goto("/admin")
    expect(res?.status()).toBe(404)
  })
})
