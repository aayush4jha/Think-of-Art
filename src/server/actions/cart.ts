"use server"

import { refresh } from "next/cache"
import { z } from "zod"
import { createAdminClient } from "@/lib/supabase/admin"
import { fail, ok, type ActionResult } from "@/lib/action-result"
import { getViewer } from "@/server/auth"
import { getCartCount, getCartId, loadCartLines, resolveCoupon } from "@/server/services/cart"
import { rateLimit } from "@/server/services/rate-limit"
import { track } from "@/server/services/analytics"
import { toActionError } from "@/server/errors"

const uuid = z.string().uuid()

export async function addToCart(artworkId: string, quantity = 1): Promise<ActionResult<{ cartCount: number }>> {
  try {
    const id = uuid.parse(artworkId)
    const qty = z.number().int().min(1).max(100).parse(quantity)
    await rateLimit("cart:add", 60, 60)

    const db = createAdminClient()
    const { data: art } = await db
      .from("artworks")
      .select("id, title, status, stock_quantity, max_per_order")
      .eq("id", id)
      .maybeSingle()
    if (!art || art.status !== "published") return fail("This artwork is no longer available.")
    if (art.stock_quantity < 1) return fail("Sorry — this artwork has sold.")

    const cartId = (await getCartId(true))!
    const { data: existing } = await db.from("cart_items").select("id, quantity").eq("cart_id", cartId).eq("artwork_id", id).maybeSingle()
    const limit = Math.min(art.max_per_order, art.stock_quantity)
    const nextQty = Math.min((existing?.quantity ?? 0) + qty, limit)
    if (existing && existing.quantity >= limit) {
      return ok({ cartCount: await getCartCount() }, limit === 1 ? "Already in your cart" : `You can add up to ${limit} of this work`)
    }
    const { error } = await db.from("cart_items").upsert({ cart_id: cartId, artwork_id: id, quantity: nextQty }, { onConflict: "cart_id,artwork_id" })
    if (error) throw error
    await db.from("carts").update({ updated_at: new Date().toISOString() }).eq("id", cartId)

    const viewer = await getViewer()
    await track("add_to_cart", { userId: viewer?.id, artworkId: id })
    refresh()
    return ok({ cartCount: await getCartCount() }, `“${art.title}” added to your cart`)
  } catch (err) {
    return toActionError(err, "Could not add this to your cart.")
  }
}

export async function updateCartQuantity(itemId: string, quantity: number): Promise<ActionResult<{ cartCount: number }>> {
  try {
    const qty = z.number().int().min(0).max(100).parse(quantity)
    const cartId = await getCartId(false)
    if (!cartId) return fail("Your cart is empty.")
    const db = createAdminClient()
    if (qty === 0) {
      await db.from("cart_items").delete().eq("id", uuid.parse(itemId)).eq("cart_id", cartId)
    } else {
      const { data: item } = await db
        .from("cart_items")
        .select("id, artwork:artworks(stock_quantity, max_per_order)")
        .eq("id", uuid.parse(itemId))
        .eq("cart_id", cartId)
        .maybeSingle()
      if (!item?.artwork) return fail("That item is no longer in your cart.")
      const limit = Math.min(item.artwork.max_per_order, item.artwork.stock_quantity)
      if (qty > limit) return fail(limit === 0 ? "This artwork has sold out." : `Only ${limit} available.`)
      await db.from("cart_items").update({ quantity: qty }).eq("id", item.id)
    }
    refresh()
    return ok({ cartCount: await getCartCount() })
  } catch (err) {
    return toActionError(err)
  }
}

export async function removeFromCart(itemId: string) {
  return updateCartQuantity(itemId, 0)
}

export async function applyCoupon(code: string): Promise<ActionResult<{ code: string }>> {
  try {
    const clean = z.string().trim().min(3).max(32).regex(/^[A-Za-z0-9_-]+$/, "Enter a valid code").parse(code)
    await rateLimit("cart:coupon", 12, 300)
    const viewer = await getViewer()
    const res = await resolveCoupon(clean, { userId: viewer?.id, email: viewer?.email })
    if ("error" in res) return fail(res.error)
    const cartId = (await getCartId(true))!
    await createAdminClient().from("carts").update({ coupon_code: res.coupon.code }).eq("id", cartId)
    refresh()
    return ok({ code: res.coupon.code }, `Coupon ${res.coupon.code} applied`)
  } catch (err) {
    return toActionError(err, "Could not apply this coupon.")
  }
}

export async function removeCoupon(): Promise<ActionResult> {
  const cartId = await getCartId(false)
  if (cartId) await createAdminClient().from("carts").update({ coupon_code: null }).eq("id", cartId)
  refresh()
  return ok(undefined)
}

/** Move a cart line to the wishlist (requires sign-in). */
export async function moveCartItemToWishlist(itemId: string): Promise<ActionResult> {
  try {
    const viewer = await getViewer()
    if (!viewer) return fail("Sign in to save artworks to your wishlist.")
    const cartId = await getCartId(false)
    if (!cartId) return fail("Your cart is empty.")
    const db = createAdminClient()
    const { data: item } = await db.from("cart_items").select("id, artwork_id").eq("id", uuid.parse(itemId)).eq("cart_id", cartId).maybeSingle()
    if (!item) return fail("That item is no longer in your cart.")
    const { data: wl } = await db.from("wishlists").upsert({ user_id: viewer.id }, { onConflict: "user_id" }).select("id").single()
    const { data: art } = await db.from("artworks").select("price_paise, sale_price_paise").eq("id", item.artwork_id).single()
    await db.from("wishlist_items").upsert(
      { wishlist_id: wl!.id, artwork_id: item.artwork_id, price_at_add_paise: art ? (art.sale_price_paise ?? art.price_paise) : null },
      { onConflict: "wishlist_id,artwork_id" }
    )
    await db.from("cart_items").delete().eq("id", item.id)
    refresh()
    return ok(undefined, "Moved to your wishlist")
  } catch (err) {
    return toActionError(err)
  }
}

/** Current cart lines for the mini-cart drawer. */
export async function getMiniCart() {
  const { lines } = await loadCartLines(await getCartId(false))
  return lines.map((l) => ({
    itemId: l.itemId, slug: l.slug, title: l.title, imageUrl: l.imageUrl,
    unitPricePaise: l.unitPricePaise, quantity: l.quantity, available: l.available,
  }))
}
