"use client"

import { useState } from "react"
import { FlaskConical, Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { reportPaymentFailure, simulateTestPayment, verifyPayment } from "@/server/actions/checkout"
import { formatPrice } from "@/lib/format"
import type { PaymentInstruction } from "@/server/services/orders"

type RazorpayHandlerResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
type RazorpayInstance = { open: () => void; on: (ev: string, cb: (r: { error: { code: string; description: string; metadata?: { payment_id?: string } } }) => void) => void }
declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => RazorpayInstance
  }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement("script")
    s.src = "https://checkout.razorpay.com/v1/checkout.js"
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error("Could not load the payment window. Check your connection and try again."))
    document.body.appendChild(s)
  })
}

export type PaymentOutcome = { status: "paid" } | { status: "failed"; message: string } | { status: "dismissed" }

/** Opens Razorpay Checkout and resolves after server-side verification. */
export async function payWithRazorpay(p: Extract<PaymentInstruction, { kind: "razorpay" }>, orderId: string, accessToken: string | null, siteName: string): Promise<PaymentOutcome> {
  await loadRazorpay()
  return new Promise((resolve) => {
    const rz = new window.Razorpay!({
      key: p.keyId,
      order_id: p.providerOrderId,
      amount: p.amountPaise,
      currency: "INR",
      name: siteName,
      description: `Order ${p.orderNumber}`,
      prefill: { name: p.name, email: p.email, contact: p.phone },
      theme: { color: "#1b1a18" },
      modal: { ondismiss: () => resolve({ status: "dismissed" }) },
      handler: async (r: RazorpayHandlerResponse) => {
        const res = await verifyPayment({ orderId, providerOrderId: r.razorpay_order_id, providerPaymentId: r.razorpay_payment_id, signature: r.razorpay_signature, provider: "razorpay", accessToken })
        resolve(res.ok ? { status: "paid" } : { status: "failed", message: res.error })
      },
    })
    rz.on("payment.failed", async (r) => {
      await reportPaymentFailure({ orderId, providerOrderId: p.providerOrderId, paymentId: r.error.metadata?.payment_id, code: r.error.code, description: r.error.description, accessToken })
    })
    rz.open()
  })
}

/** Simulated gateway dialog — clearly marked, no money moves. */
export function TestPaymentDialog({ open, instruction, orderId, accessToken, onResult }: {
  open: boolean
  instruction: Extract<PaymentInstruction, { kind: "test" }> | null
  orderId: string | null
  accessToken: string | null
  onResult: (o: PaymentOutcome) => void
}) {
  const [pending, setPending] = useState<"success" | "failure" | null>(null)
  const run = async (outcome: "success" | "failure") => {
    if (!instruction || !orderId) return
    setPending(outcome)
    const res = await simulateTestPayment({ orderId, providerOrderId: instruction.providerOrderId, outcome, accessToken })
    setPending(null)
    if (!res.ok) return onResult({ status: "failed", message: res.error })
    onResult(res.data.status === "failed" ? { status: "failed", message: "The test payment was declined." } : { status: "paid" })
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onResult({ status: "dismissed" })}>
      <DialogContent className="rounded-[2px] sm:max-w-md">
        <DialogHeader>
          <p className="inline-flex w-fit items-center gap-1.5 bg-warning/15 px-2 py-1 text-[11px] font-semibold tracking-wider text-warning uppercase"><FlaskConical className="size-3.5" /> Test mode</p>
          <DialogTitle className="font-display text-2xl font-medium">Simulated payment</DialogTitle>
          <DialogDescription>
            Razorpay keys are not configured, so this environment uses a test gateway. No money will be charged. The order will be marked as a test payment.
          </DialogDescription>
        </DialogHeader>
        {instruction && (
          <div className="border border-hairline bg-wall/50 p-4 text-sm">
            <div className="flex justify-between"><span className="text-stone">Order</span><span>{instruction.orderNumber}</span></div>
            <div className="mt-1 flex justify-between"><span className="text-stone">Amount</span><span className="font-medium">{formatPrice(instruction.amountPaise)}</span></div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={!!pending} onClick={() => run("failure")}>{pending === "failure" && <Loader2 className="animate-spin" />} Simulate failure</Button>
          <Button disabled={!!pending} onClick={() => run("success")}>{pending === "success" && <Loader2 className="animate-spin" />} Simulate success</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
