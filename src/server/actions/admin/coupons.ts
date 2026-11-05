"use server"

import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { assertStaff } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { toActionError } from "@/server/errors"

const optUuid = z.union([z.literal(""), z.string().uuid()]).transform((v) => v || null)
const optInt = z.union([z.literal(""), z.coerce.number().int().positive()]).transform((v) => (v === "" ? null : v))
const optDate = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)]).transform((v) => (v ? new Date(`${v}:00+05:30`).toISOString() : null))

const couponSchema = z
  .object({
    id: z.union([z.literal(""), z.string().uuid()]).transform((v) => v || null),
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, "3–32 letters, numbers, - or _"),
    description: z.string().trim().max(200).optional(),
    discountType: z.enum(["percentage", "fixed"]),
    discountValue: z.coerce.number().positive("Enter a discount"),
    maxDiscountRupees: z.union([z.literal(""), z.coerce.number().positive()]).transform((v) => (v === "" ? null : Math.round(v * 100))),
    minCartRupees: z.union([z.literal(""), z.coerce.number().min(0)]).transform((v) => (v === "" ? 0 : Math.round(v * 100))),
    firstOrderOnly: z.boolean(),
    categoryId: optUuid,
    startsAt: optDate,
    expiresAt: optDate,
    usageLimit: optInt,
    perUserLimit: optInt,
    isActive: z.boolean(),
  })
  .refine((d) => d.discountType !== "percentage" || (d.discountValue >= 1 && d.discountValue <= 100 && Number.isInteger(d.discountValue)), { message: "Percentage must be a whole number from 1 to 100", path: ["discountValue"] })
  .refine((d) => !d.startsAt || !d.expiresAt || d.startsAt < d.expiresAt, { message: "Expiry must be after the start", path: ["expiresAt"] })

export async function saveCoupon(_: unknown, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const raw = Object.fromEntries(["id", "code", "description", "discountType", "discountValue", "maxDiscountRupees", "minCartRupees", "categoryId", "startsAt", "expiresAt", "usageLimit", "perUserLimit"].map((k) => [k, (fd.get(k) as string | null) ?? ""]))
  const parsed = couponSchema.safeParse({ ...raw, description: raw.description || undefined, firstOrderOnly: fd.get("firstOrderOnly") === "on", isActive: fd.get("isActive") === "on" })
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const d = parsed.data
    const row = {
      code: d.code,
      description: d.description ?? null,
      discount_type: d.discountType,
      discount_value: d.discountType === "fixed" ? Math.round(d.discountValue * 100) : d.discountValue,
      max_discount_paise: d.discountType === "percentage" ? d.maxDiscountRupees : null,
      min_cart_paise: d.minCartRupees,
      first_order_only: d.firstOrderOnly,
      category_id: d.categoryId,
      starts_at: d.startsAt,
      expires_at: d.expiresAt,
      usage_limit: d.usageLimit,
      per_user_limit: d.perUserLimit,
      is_active: d.isActive,
    }
    const supabase = await createClient()
    const res = d.id
      ? await supabase.from("coupons").update(row).eq("id", d.id).select("id").single()
      : await supabase.from("coupons").insert({ ...row, created_by: viewer.id }).select("id").single()
    if (res.error) {
      if (res.error.code === "23505") return fail("A coupon with this code already exists.", { code: ["Already in use"] })
      throw res.error
    }
    await audit(viewer, d.id ? "coupon.update" : "coupon.create", "coupon", res.data.id, d.code)
    return ok({ id: res.data.id }, "Coupon saved")
  } catch (err) {
    return toActionError(err)
  }
}

export async function setCouponActive(id: string, active: boolean): Promise<ActionResult> {
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { data, error } = await supabase.from("coupons").update({ is_active: active }).eq("id", z.string().uuid().parse(id)).select("code").single()
    if (error) throw error
    await audit(viewer, active ? "coupon.activate" : "coupon.deactivate", "coupon", id, data.code)
    return ok(undefined, active ? "Coupon activated" : "Coupon deactivated")
  } catch (err) {
    return toActionError(err)
  }
}

export async function deleteCoupon(id: string): Promise<ActionResult> {
  try {
    const viewer = await assertStaff()
    const supabase = await createClient()
    const { data: c } = await supabase.from("coupons").select("code, used_count").eq("id", z.string().uuid().parse(id)).single()
    if (!c) return fail("Coupon not found.")
    if (c.used_count > 0) return fail("This coupon has been used, so it can only be deactivated (order history keeps the reference).")
    const { error } = await supabase.from("coupons").delete().eq("id", id)
    if (error) throw error
    await audit(viewer, "coupon.delete", "coupon", id, c.code)
    return ok(undefined, "Coupon deleted")
  } catch (err) {
    return toActionError(err)
  }
}
