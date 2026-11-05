import { expect, type Page } from "@playwright/test"
import { createClient } from "@supabase/supabase-js"
import { config } from "dotenv"

config({ path: ".env.local", quiet: true })

export const PASSWORD = "ThinkOfArt#2026"
export const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

export async function login(page: Page, email: string, next = "/") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`)
  await page.fill("#email", email)
  await page.fill("#password", PASSWORD)
  await page.getByRole("button", { name: "Sign in" }).click()
  await page.waitForURL((u) => !u.pathname.startsWith("/login"))
}

/** A purchasable edition with plenty of stock, so tests never exhaust originals. */
export async function purchasableEdition() {
  const { data } = await db.from("artworks").select("slug, title").eq("status", "published").neq("edition_type", "original").gt("stock_quantity", 3).order("price_paise").limit(1).single()
  return data!
}

export async function waitForCartCount(page: Page, n: number) {
  await expect(page.getByRole("link", { name: new RegExp(`Cart \\(${n} item`) })).toBeVisible()
}

export const authState = (role: "admin" | "customer") => `playwright/.auth/${role}.json`

/** Navigate and wait until client components are hydrated (network settled). */
export async function gotoReady(page: Page, url: string) {
  await page.goto(url)
  await page.waitForLoadState("networkidle")
}
