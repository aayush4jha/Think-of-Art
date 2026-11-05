"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { retryPayment } from "@/server/actions/checkout"
import { payWithRazorpay, TestPaymentDialog } from "@/components/checkout/payment-flow"
import type { PaymentInstruction } from "@/server/services/orders"

export function PayNowButton({ orderId, token, siteName }: { orderId: string; token: string | null; siteName: string }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [test, setTest] = useState<Extract<PaymentInstruction, { kind: "test" }> | null>(null)
  const done = () => router.refresh()

  return (
    <>
      <Button
        size="lg"
        disabled={pending}
        onClick={async () => {
          setPending(true)
          const res = await retryPayment(orderId, token)
          if (!res.ok) {
            setPending(false)
            toast.error(res.error)
            return
          }
          if (res.data.kind === "test") {
            setTest(res.data)
            setPending(false)
            return
          }
          if (res.data.kind === "razorpay") {
            const outcome = await payWithRazorpay(res.data, orderId, token, siteName)
            if (outcome.status === "failed") toast.error(outcome.message)
            if (outcome.status === "paid") toast.success("Payment received — thank you!")
          }
          setPending(false)
          done()
        }}
      >
        {pending && <Loader2 className="animate-spin" />} Complete payment
      </Button>
      <TestPaymentDialog
        open={!!test}
        instruction={test}
        orderId={orderId}
        accessToken={token}
        onResult={(o) => {
          setTest(null)
          if (o.status === "failed") toast.error(o.message)
          if (o.status === "paid") toast.success("Payment received — thank you!")
          done()
        }}
      />
    </>
  )
}
