"use client"

import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cancelMyOrder } from "@/server/actions/account"

export function CancelOrderButton({ orderId, paid }: { orderId: string; paid: boolean }) {
  const [reason, setReason] = useState("")
  const [pending, start] = useTransition()
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button variant="outline">Cancel order</Button></AlertDialogTrigger>
      <AlertDialogContent className="rounded-[2px]">
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
          <AlertDialogDescription>{paid ? "Your payment will be refunded to the original method within 5–7 working days." : "The artwork will be released for other collectors."}</AlertDialogDescription>
        </AlertDialogHeader>
        <label htmlFor="cancel-reason" className="text-sm font-medium">Reason</label>
        <Textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="e.g. ordered the wrong size" />
        <AlertDialogFooter>
          <AlertDialogCancel>Keep order</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending || reason.trim().length < 3}
            onClick={(e) => {
              e.preventDefault()
              start(async () => {
                const res = await cancelMyOrder(orderId, reason)
                if (res.ok) toast.success(res.message)
                else toast.error(res.error)
              })
            }}
          >
            {pending && <Loader2 className="animate-spin" />} Cancel order
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
