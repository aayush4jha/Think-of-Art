import "server-only"
import { cookies } from "next/headers"
import { createHash, randomBytes } from "node:crypto"
import { createAdminClient } from "@/lib/supabase/admin"
import { computeQuote, type DeliveryMethod, type PaymentMethodKind, type PricingCoupon, type PricingLine } from "@/lib/pricing"
import { getSettings } from "@/server/settings"
import { getViewer } from "@/server/auth"

export const GUEST_CART_COOKIE = "toa_cart"

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex")

/**
 * Carts are always accessed with the service role after the owner has been
 * established server-side: a verified session for users, or an httpOnly
 * random token (stored hashed) for guests.
 */
async function resolveOwner(): Promise<{ userId: string } | { guestHash: string } | null> {
  const viewer = await getViewer()
  if (viewer) return { userId: viewer.id }
  const token = (await cookies()).get(GUEST_CART_COOKIE)?.value
  return token && /^[a-f0-9]{64}$/.test(token) ? { guestHash: sha256(token) } : null
}

export async function getCartId(create: boolean): Promise<string | null> {
  const db = createAdminClient()
  let owner = await resolveOwner()

  if (owner) {
    const q = db.from("carts").select("id")
    const { data } = await ("userId" in owner ? q.eq("user_id", owner.userId) : q.eq("guest_token_hash", owner.guestHash)).maybeSingle()
    if (data) return data.id
  }
  if (!create) return null

  if (!owner) {
    const token = randomBytes(32).toString("hex")
    ;(await cookies()).set(GUEST_CART_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 60,
    })
    owner = { guestHash: sha256(token) }
  }
  const { data, error } = await db
    .from("carts")
    .upsert("userId" in owner ? { user_id: owner.userId } : { guest_token_hash: owner.guestHash }, {
      onConflict: "userId" in owner ? "user_id" : "guest_token_hash",
    })
    .select("id")
    .single()
  if (error) throw new Error(`Could not create cart: ${error.message}`)
  return data.id
}

/** Move a guest cart into the signed-in user's cart (called after login). */
export async function mergeGuestCart(userId: string) {
  const jar = await cookies()
  const token = jar.get(GUEST_CART_COOKIE)?.value
  if (!token) return
  const db = createAdminClient()
  const { data: guest } = await db
    .from("carts")
    .select("id, coupon_code, cart_items(artwork_id, quantity)")
    .eq("guest_token_hash", sha256(token))
    .maybeSingle()
  jar.delete(GUEST_CART_COOKIE)
  if (!guest) return

  const { data: userCart } = await db.from("carts").upsert({ user_id: userId }, { onConflict: "user_id" }).select("id, coupon_code").single()
  if (userCart && guest.cart_items.length > 0) {
    await db.from("cart_items").upsert(
      guest.cart_items.map((i) => ({ cart_id: userCart.id, artwork_id: i.artwork_id, quantity: i.quantity })),
      { onConflict: "cart_id,artwork_id", ignoreDuplicates: true }
    )
    if (!userCart.coupon_code && guest.coupon_code) {
      await db.from("carts").update({ coupon_code: guest.coupon_code }).eq("id", userCart.id)
    }
  }
  await db.from("carts").delete().eq("id", guest.id)
}

export type CartLine = {
  itemId: string
  artworkId: string
  slug: string
  title: string
  categoryId: string
  imageUrl: string | null
  editionType: "original" | "limited_edition" | "open_edition"
  widthCm: number
  heightCm: number
  unitPricePaise: number
  listPricePaise: number
  quantity: number
  maxQuantity: number
  stock: number
  available: boolean
  gstRatePercent: number | null
  shipsInDays: number
  addedAt: string
}

export async function loadCartLines(cartId: string | null): Promise<{ lines: CartLine[]; couponCode: string | null }> {
  if (!cartId) return { lines: [], couponCode: null }
  const db = createAdminClient()
  const { data } = await db
    .from("carts")
    .select(
      `coupon_code,
       cart_items(id, quantity, added_at, artwork:artworks(
         id, slug, title, status, price_paise, sale_price_paise, stock_quantity, max_per_order, edition_type, width_cm, height_cm, category_id, ships_in_days,
         category:categories(gst_rate_percent),
         images:artwork_images(url, is_primary, sort_order)
       ))`
    )
    .eq("id", cartId)
    .maybeSingle()
  if (!data) return { lines: [], couponCode: null }

  const lines: CartLine[] = []
  for (const item of data.cart_items) {
    const a = item.artwork
    if (!a) continue
    const image = [...a.images].sort((x, y) => Number(y.is_primary) - Number(x.is_primary) || x.sort_order - y.sort_order)[0]
    const available = a.status === "published" && a.stock_quantity > 0
    const maxQuantity = Math.max(0, Math.min(a.max_per_order, a.stock_quantity))
    lines.push({
      itemId: item.id,
      artworkId: a.id,
      slug: a.slug,
      title: a.title,
      categoryId: a.category_id,
      imageUrl: image?.url ?? null,
      editionType: a.edition_type,
      widthCm: a.width_cm,
      heightCm: a.height_cm,
      unitPricePaise: a.sale_price_paise ?? a.price_paise,
      listPricePaise: a.price_paise,
      quantity: available ? Math.min(item.quantity, maxQuantity) : item.quantity,
      maxQuantity,
      stock: a.stock_quantity,
      available,
      gstRatePercent: a.category?.gst_rate_percent ?? null,
      shipsInDays: a.ships_in_days,
      addedAt: item.added_at,
    })
  }
  lines.sort((x, y) => x.addedAt.localeCompare(y.addedAt))
  return { lines, couponCode: data.coupon_code }
}

/** Server-side coupon lookup with date, usage and first-order checks. */
export async function resolveCoupon(
  code: string,
  who: { userId?: string | null; email?: string | null }
): Promise<{ coupon: PricingCoupon } | { error: string }> {
  const db = createAdminClient()
  const { data: c } = await db.from("coupons").select("*").ilike("code", code.trim()).maybeSingle()
  const now = Date.now()
  if (!c || !c.is_active) return { error: "This coupon code is not valid." }
  if (c.starts_at && new Date(c.starts_at).getTime() > now) return { error: "This coupon is not active yet." }
  if (c.expires_at && new Date(c.expires_at).getTime() <= now) return { error: "This coupon has expired." }
  if (c.usage_limit != null && c.used_count >= c.usage_limit) return { error: "This coupon has reached its usage limit." }

  if ((c.per_user_limit != null || c.first_order_only) && !who.userId && !who.email) {
    return { error: "Sign in or enter your email at checkout to use this coupon." }
  }
  const ownerFilter = [who.userId ? `user_id.eq.${who.userId}` : null, who.email ? `email.eq."${who.email.toLowerCase().replace(/"/g, "")}"` : null]
    .filter(Boolean)
    .join(",")
  if (c.per_user_limit != null && ownerFilter) {
    const { count } = await db.from("coupon_usage").select("id", { count: "exact", head: true }).eq("coupon_id", c.id).or(ownerFilter)
    if ((count ?? 0) >= c.per_user_limit) return { error: "You have already used this coupon." }
  }
  if (c.first_order_only && ownerFilter) {
    const { count } = await db
      .from("orders")
      .select("id", { count: "exact", head: true })
      .or(ownerFilter)
      .not("status", "in", "(pending_payment,payment_failed,expired,cancelled)")
    if ((count ?? 0) > 0) return { error: "This coupon is only valid on your first order." }
  }
  return {
    coupon: {
      id: c.id,
      code: c.code,
      discountType: c.discount_type,
      discountValue: c.discount_value,
      maxDiscountPaise: c.max_discount_paise,
      minCartPaise: c.min_cart_paise,
      categoryId: c.category_id,
    },
  }
}

export function toPricingLines(lines: CartLine[]): PricingLine[] {
  return lines
    .filter((l) => l.available && l.quantity > 0)
    .map((l) => ({
      artworkId: l.artworkId,
      title: l.title,
      unitPricePaise: l.unitPricePaise,
      quantity: l.quantity,
      categoryId: l.categoryId,
      gstRatePercent: l.gstRatePercent,
    }))
}

export async function quoteCart(
  lines: CartLine[],
  opts: { couponCode?: string | null; deliveryMethod?: DeliveryMethod; paymentMethod?: PaymentMethodKind; shippingState?: string | null; email?: string | null }
) {
  const settings = await getSettings()
  const viewer = await getViewer()
  let coupon: PricingCoupon | null = null
  let couponError: string | null = null
  if (opts.couponCode) {
    const res = await resolveCoupon(opts.couponCode, { userId: viewer?.id, email: opts.email ?? viewer?.email })
    if ("coupon" in res) coupon = res.coupon
    else couponError = res.error
  }
  const quote = computeQuote(toPricingLines(lines), coupon, {
    tax: settings.tax,
    shipping: settings.shipping,
    commerce: settings.commerce,
    deliveryMethod: opts.deliveryMethod ?? "standard",
    paymentMethod: opts.paymentMethod,
    shippingState: opts.shippingState,
  })
  return { quote: { ...quote, couponError: couponError ?? quote.couponError }, settings }
}

export async function getCartCount(): Promise<number> {
  const cartId = await getCartId(false)
  if (!cartId) return 0
  const { data } = await createAdminClient().from("cart_items").select("quantity").eq("cart_id", cartId)
  return (data ?? []).reduce((s, r) => s + r.quantity, 0)
}
