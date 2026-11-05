import { describe, expect, it } from "vitest"
import { createHmac } from "node:crypto"
import { hmacHex, safeEqualHex, verifyPaymentSignature, verifyWebhookSignature } from "@/server/integrations/razorpay"
import { sniffImageType } from "@/server/services/uploads"

describe("Razorpay signatures", () => {
  const secret = "test_secret_123"
  it("accepts a valid checkout signature and rejects tampering", () => {
    const sig = createHmac("sha256", secret).update("order_1|pay_1").digest("hex")
    expect(verifyPaymentSignature(secret, "order_1", "pay_1", sig)).toBe(true)
    expect(verifyPaymentSignature(secret, "order_1", "pay_2", sig)).toBe(false)
    expect(verifyPaymentSignature("other", "order_1", "pay_1", sig)).toBe(false)
    expect(verifyPaymentSignature(secret, "order_1", "pay_1", "not-hex")).toBe(false)
    expect(verifyPaymentSignature(secret, "order_1", "pay_1", "")).toBe(false)
  })
  it("verifies webhook bodies byte-for-byte", () => {
    const body = JSON.stringify({ event: "payment.captured", payload: {} })
    const sig = hmacHex("whsec", body)
    expect(verifyWebhookSignature(body, sig, "whsec")).toBe(true)
    expect(verifyWebhookSignature(body + " ", sig, "whsec")).toBe(false)
    expect(verifyWebhookSignature(body, null, "whsec")).toBe(false)
    expect(verifyWebhookSignature(body, sig, undefined)).toBe(false)
  })
  it("compares in constant time only for equal-length hex", () => {
    expect(safeEqualHex("ab", "ab")).toBe(true)
    expect(safeEqualHex("ab", "abcd")).toBe(false)
  })
})

describe("upload sniffing", () => {
  it("identifies images by magic bytes, not extension", () => {
    expect(sniffImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("jpeg")
    expect(sniffImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))).toBe("png")
    expect(sniffImageType(Buffer.from("RIFF\0\0\0\0WEBPVP8 "))).toBe("webp")
    expect(sniffImageType(Buffer.from("\0\0\0\x1cftypavif\0\0"))).toBe("avif")
    expect(sniffImageType(Buffer.from("%PDF-1.7 hello"))).toBe("pdf")
    expect(sniffImageType(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'>"))).toBeNull()
    expect(sniffImageType(Buffer.from("<?php echo 1; ?>   "))).toBeNull()
  })
})
