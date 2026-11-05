"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Heart } from "lucide-react"
import { toast } from "sonner"
import { useViewer } from "@/components/providers/viewer-provider"
import { toggleWishlist } from "@/server/actions/engagement"
import { cn } from "@/lib/utils"

export function WishlistButton({ artworkId, className, variant = "icon", title }: { artworkId: string; className?: string; variant?: "icon" | "full"; title?: string }) {
  const viewer = useViewer()
  const router = useRouter()
  const [pending, start] = useTransition()
  const on = viewer.isWishlisted(artworkId)

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (viewer.loaded && !viewer.user) {
      toast("Sign in to save artworks", { action: { label: "Sign in", onClick: () => router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`) } })
      return
    }
    viewer.setWishlisted(artworkId, !on)
    start(async () => {
      const res = await toggleWishlist(artworkId)
      if (!res.ok) {
        viewer.setWishlisted(artworkId, on)
        if (res.error === "SIGN_IN_REQUIRED") router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`)
        else toast.error(res.error)
        return
      }
      viewer.setWishlisted(artworkId, res.data.wishlisted)
      toast.success(res.message, res.data.wishlisted ? { action: { label: "View", onClick: () => router.push("/wishlist") } } : undefined)
    })
  }

  const label = on ? `Remove ${title ?? "artwork"} from wishlist` : `Save ${title ?? "artwork"} to wishlist`
  if (variant === "full") {
    return (
      <button type="button" onClick={onClick} disabled={pending} aria-pressed={on} aria-label={label}
        className={cn("inline-flex h-12 items-center justify-center gap-2 border border-ink/80 px-5 text-[13px] font-medium tracking-[0.02em] transition-colors hover:bg-ink hover:text-paper", className)}>
        <Heart className={cn("size-4", on && "fill-vermilion text-vermilion")} />
        {on ? "Saved" : "Save"}
      </button>
    )
  }
  return (
    <button type="button" onClick={onClick} disabled={pending} aria-pressed={on} aria-label={label}
      className={cn("grid size-9 place-items-center rounded-full bg-paper/90 text-ink shadow-sm backdrop-blur transition hover:bg-paper", className)}>
      <Heart className={cn("size-[17px]", on && "fill-vermilion text-vermilion")} strokeWidth={1.7} />
    </button>
  )
}
