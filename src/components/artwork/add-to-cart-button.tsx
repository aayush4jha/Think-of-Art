"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, ShoppingBag } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useViewer } from "@/components/providers/viewer-provider"
import { addToCart } from "@/server/actions/cart"
import { cn } from "@/lib/utils"

export function AddToCartButton({ artworkId, quantity = 1, soldOut, className, size = "lg", buyNow, label, variant = "default" }: {
  artworkId: string
  quantity?: number
  soldOut?: boolean
  className?: string
  size?: "default" | "lg" | "sm"
  buyNow?: boolean
  label?: string
  variant?: "default" | "outline"
}) {
  const [pending, start] = useTransition()
  const router = useRouter()
  const viewer = useViewer()

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    start(async () => {
      const res = await addToCart(artworkId, quantity)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      viewer.setCartCount(res.data.cartCount)
      if (buyNow) {
        router.push("/checkout")
        return
      }
      toast.success(res.message ?? "Added to cart", { action: { label: "View cart", onClick: () => router.push("/cart") } })
    })
  }

  if (soldOut) {
    return <Button size={size} disabled className={cn("w-full", className)}>Sold</Button>
  }
  return (
    <Button size={size} variant={variant} onClick={onClick} disabled={pending} className={cn("w-full", className)}>
      {pending ? <Loader2 className="animate-spin" /> : !buyNow && <ShoppingBag />}
      {label ?? (buyNow ? "Buy now" : "Add to cart")}
    </Button>
  )
}
