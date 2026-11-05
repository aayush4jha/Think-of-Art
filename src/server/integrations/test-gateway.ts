import "server-only"
import { createHash, randomBytes } from "node:crypto"
import { integrations } from "@/server/env"
import { hmacHex } from "./razorpay"

/**
 * Simulated payment gateway for development and staging when Razorpay keys
 * are absent. It mirrors Razorpay's signature scheme so the same server-side
 * verification path is exercised. Orders paid this way are recorded with
 * provider "test" and labelled TEST everywhere — no money ever moves.
 */
export function testGatewayEnabled() {
  return integrations.testPayments
}

function secret() {
  // Derived server-side secret; never sent to the client.
  return createHash("sha256").update(`toa-test-gateway:${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`).digest("hex")
}

export function createTestOrderId() {
  return `test_order_${randomBytes(9).toString("hex")}`
}

export function signTestPayment(providerOrderId: string) {
  const paymentId = `test_pay_${randomBytes(9).toString("hex")}`
  return { paymentId, signature: hmacHex(secret(), `${providerOrderId}|${paymentId}`) }
}

export function testGatewaySecret() {
  return secret()
}
