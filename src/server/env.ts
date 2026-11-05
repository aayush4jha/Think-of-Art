import "server-only"
import { z } from "zod"

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3400"),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  ALLOW_TEST_PAYMENTS: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("Think Of Art <hello@thinkofart.in>"),
  SHIPROCKET_EMAIL: z.string().optional(),
  SHIPROCKET_PASSWORD: z.string().optional(),
  SHIPROCKET_PICKUP_LOCATION: z.string().default("Primary"),
  SHIPROCKET_WEBHOOK_TOKEN: z.string().optional(),
  CRON_SECRET: z.string().optional(),
})

const parsed = schema.parse(
  Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, v === "" ? undefined : v]))
)

export const env = parsed

export const siteUrl = parsed.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")

export const integrations = {
  razorpay: Boolean(parsed.RAZORPAY_KEY_ID && parsed.RAZORPAY_KEY_SECRET),
  razorpayWebhook: Boolean(parsed.RAZORPAY_WEBHOOK_SECRET),
  /** Simulated gateway: on in dev/test, opt-in only in production */
  testPayments:
    parsed.ALLOW_TEST_PAYMENTS === "true" || (parsed.NODE_ENV !== "production" && parsed.ALLOW_TEST_PAYMENTS !== "false"),
  email: Boolean(parsed.RESEND_API_KEY),
  shiprocket: Boolean(parsed.SHIPROCKET_EMAIL && parsed.SHIPROCKET_PASSWORD),
}
