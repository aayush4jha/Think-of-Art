import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import { env, integrations } from "@/server/env"

/** Razorpay REST client (https://razorpay.com/docs/api). Amounts are in paise. */
const BASE = "https://api.razorpay.com/v1"

export class RazorpayError extends Error {
  constructor(message: string, public code?: string) {
    super(message)
  }
}

function authHeader() {
  if (!integrations.razorpay) throw new RazorpayError("Razorpay is not configured")
  return `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64")}`
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { Authorization: authHeader(), "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(15_000),
  })
  const body = (await res.json().catch(() => ({}))) as T & { error?: { code?: string; description?: string } }
  if (!res.ok) throw new RazorpayError(body.error?.description ?? `Razorpay ${path} failed (${res.status})`, body.error?.code)
  return body
}

export type RazorpayOrder = { id: string; amount: number; currency: string; status: string; receipt: string }
export type RazorpayPayment = { id: string; order_id: string; amount: number; currency: string; status: "created" | "authorized" | "captured" | "refunded" | "failed"; method: string; error_code?: string | null; error_description?: string | null }
export type RazorpayRefund = { id: string; payment_id: string; amount: number; status: "pending" | "processed" | "failed" }

export function razorpayKeyId() {
  return env.RAZORPAY_KEY_ID!
}

export async function createRazorpayOrder(input: { amountPaise: number; receipt: string; notes: Record<string, string> }) {
  return call<RazorpayOrder>("/orders", {
    method: "POST",
    body: JSON.stringify({ amount: input.amountPaise, currency: "INR", receipt: input.receipt.slice(0, 40), notes: input.notes, payment_capture: 1 }),
  })
}

export async function fetchRazorpayPayment(paymentId: string) {
  return call<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}`)
}

export async function captureRazorpayPayment(paymentId: string, amountPaise: number) {
  return call<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}/capture`, {
    method: "POST",
    body: JSON.stringify({ amount: amountPaise, currency: "INR" }),
  })
}

export async function createRazorpayRefund(paymentId: string, amountPaise: number, notes: Record<string, string>) {
  return call<RazorpayRefund>(`/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: "POST",
    body: JSON.stringify({ amount: amountPaise, speed: "normal", notes }),
  })
}

export function hmacHex(secret: string, payload: string) {
  return createHmac("sha256", secret).update(payload).digest("hex")
}

/** Constant-time comparison of hex signatures. */
export function safeEqualHex(a: string, b: string) {
  if (!/^[a-f0-9]+$/i.test(a) || !/^[a-f0-9]+$/i.test(b) || a.length !== b.length) return false
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"))
}

/** Checkout handler signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export function verifyPaymentSignature(secret: string, orderId: string, paymentId: string, signature: string) {
  return safeEqualHex(hmacHex(secret, `${orderId}|${paymentId}`), signature)
}

/** Webhook signature: HMAC_SHA256(raw request body, webhook secret). */
export function verifyWebhookSignature(rawBody: string, signature: string | null, secret = env.RAZORPAY_WEBHOOK_SECRET) {
  if (!secret || !signature) return false
  return safeEqualHex(hmacHex(secret, rawBody), signature)
}
