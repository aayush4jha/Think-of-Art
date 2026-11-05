"use client"

import { useState } from "react"
import { Check, Loader2, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { deleteReview, moderateReview } from "@/server/actions/admin/catalog-reviews"
import { ConfirmAction, useActionRunner } from "./common"

export function ReviewActions({ id, status }: { id: string; status: string }) {
  const [note, setNote] = useState("")
  const { pending, run } = useActionRunner()
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "approved" && <Button size="sm" disabled={pending} onClick={() => run(() => moderateReview(id, "approved", note))}>{pending ? <Loader2 className="animate-spin" /> : <Check />} Approve</Button>}
      {status !== "rejected" && (
        <>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal note (optional)" aria-label="Moderation note" className="h-9 w-48 border border-hairline px-2 text-xs" />
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => moderateReview(id, "rejected", note))}><X /> Reject</Button>
        </>
      )}
      <ConfirmAction label={<Trash2 />} variant="ghost" size="icon-sm" title="Delete this review?" description="The review is removed permanently and ratings are recalculated." destructive confirmLabel="Delete" action={() => deleteReview(id)} />
    </div>
  )
}
