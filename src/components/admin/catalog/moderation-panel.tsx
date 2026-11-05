"use client"

import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import { removeArtwork } from "@/server/actions/admin/catalog-artworks"
import { ConfirmAction } from "./common"

export function RemoveArtworkButton({ id, hasOrders }: { id: string; hasOrders: boolean }) {
  const router = useRouter()
  return (
    <ConfirmAction
      label={<><Trash2 /> {hasOrders ? "Archive" : "Delete"}</>}
      title={hasOrders ? "Archive this artwork?" : "Delete this artwork permanently?"}
      description={hasOrders ? "It has order history, so it will be archived and hidden from the store. Orders keep their records." : "This removes the artwork and its images. This cannot be undone."}
      confirmLabel={hasOrders ? "Archive" : "Delete"}
      destructive
      action={() => removeArtwork(id)}
      onDone={(r) => r.ok && !(r.data as { archived: boolean }).archived && router.push("/admin/artworks")}
    />
  )
}
