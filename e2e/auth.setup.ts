import { test as setup } from "@playwright/test"
import { login } from "./helpers"

/** Sign each role in once and reuse the session (keeps the suite under the sign-in rate limit). */
const ROLES = [
  ["admin", "admin@thinkofart.test", "/admin"],
  ["customer", "diya.k@example.com", "/account"],
] as const

for (const [role, email, next] of ROLES) {
  setup(`authenticate ${role}`, async ({ page }) => {
    await login(page, email, next)
    await page.context().storageState({ path: `playwright/.auth/${role}.json` })
  })
}
