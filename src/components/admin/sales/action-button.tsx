"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import type { ActionResult } from "@/lib/action-result"

/** Runs a bound server action, optionally behind a confirmation dialog, then refreshes. */
export function ActionButton({ action, label, confirm, variant = "outline", size = "sm", className }: {
  action: () => Promise<ActionResult<unknown>>
  label: React.ReactNode
  confirm?: { title: string; description: string; confirmLabel?: string; destructive?: boolean }
  variant?: "default" | "outline" | "secondary" | "ghost" | "destructive" | "accent"
  size?: "default" | "sm" | "xs" | "lg"
  className?: string
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const run = () =>
    start(async () => {
      const res = await action()
      setOpen(false)
      if (!res.ok) return void toast.error(res.error)
      toast.success(res.message ?? "Done")
      router.refresh()
    })
  return (
    <>
      <Button type="button" variant={variant} size={size} className={className} disabled={pending} onClick={() => (confirm ? setOpen(true) : run())}>
        {pending && <Loader2 className="animate-spin" />} {label}
      </Button>
      {confirm && (
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogContent className="rounded-[2px]">
            <AlertDialogHeader>
              <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
              <AlertDialogDescription>{confirm.description}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault()
                  run()
                }}
                disabled={pending}
                className={confirm.destructive ? "bg-destructive text-white hover:bg-destructive/90" : undefined}
              >
                {pending && <Loader2 className="animate-spin" />} {confirm.confirmLabel ?? "Confirm"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  )
}
