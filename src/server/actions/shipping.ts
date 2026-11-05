"use server"

import { z } from "zod"
import { fail, ok, type ActionResult } from "@/lib/action-result"
import { getSettings } from "@/server/settings"
import { integrations } from "@/server/env"
import { rateLimit } from "@/server/services/rate-limit"

/** Delivery estimate for a PIN code. Uses Shiprocket serviceability when configured. */
export async function checkPincode(pin: string, shipsInDays: number): Promise<ActionResult<{ serviceable: boolean; minDays: number; maxDays: number; cod: boolean; source: "courier" | "estimate" }>> {
  const parsed = z.string().regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit PIN code").safeParse(pin.trim())
  if (!parsed.success) return fail(parsed.error.issues[0]!.message)
  const days = z.number().int().min(0).max(90).catch(5).parse(shipsInDays)
  try {
    await rateLimit("pincode", 30, 300)
  } catch (e) {
    return fail((e as Error).message)
  }
  const s = await getSettings()
  if (integrations.shiprocket && /^[1-9][0-9]{5}$/.test(s.general.address.match(/\b[1-9][0-9]{5}\b/)?.[0] ?? "")) {
    try {
      const { checkServiceability } = await import("@/server/integrations/shiprocket")
      const pickup = s.general.address.match(/\b[1-9][0-9]{5}\b/)![0]
      const res = await checkServiceability(parsed.data, 2, true, pickup)
      const couriers = res.data?.available_courier_companies ?? []
      if (couriers.length === 0) return ok({ serviceable: false, minDays: 0, maxDays: 0, cod: false, source: "courier" })
      const etas = couriers.map((c) => Number(c.estimated_delivery_days)).filter((n) => Number.isFinite(n))
      return ok({ serviceable: true, minDays: days + Math.min(...etas), maxDays: days + Math.max(...etas), cod: couriers.some((c) => c.cod === 1), source: "courier" })
    } catch (err) {
      console.warn("[pincode] serviceability lookup failed, falling back to estimate", err)
    }
  }
  return ok({
    serviceable: true,
    minDays: days + s.shipping.standard_days_min,
    maxDays: days + s.shipping.standard_days_max,
    cod: s.commerce.cod_enabled,
    source: "estimate",
  })
}
