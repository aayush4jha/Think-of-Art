import "server-only"
import { env, integrations } from "@/server/env"

/**
 * Shiprocket REST client (https://apidocs.shiprocket.in). Only used when
 * SHIPROCKET_EMAIL / SHIPROCKET_PASSWORD are configured; otherwise admins
 * record courier and tracking details manually.
 */
const BASE = "https://apiv2.shiprocket.in/v1/external"
let token: { value: string; expires: number } | null = null

export class ShiprocketError extends Error {}

async function authToken(): Promise<string> {
  if (!integrations.shiprocket) throw new ShiprocketError("Shiprocket is not configured")
  if (token && token.expires > Date.now()) return token.value
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: env.SHIPROCKET_EMAIL, password: env.SHIPROCKET_PASSWORD }),
    signal: AbortSignal.timeout(10_000),
  })
  const body = (await res.json().catch(() => ({}))) as { token?: string; message?: string }
  if (!res.ok || !body.token) throw new ShiprocketError(body.message ?? `Shiprocket auth failed (${res.status})`)
  token = { value: body.token, expires: Date.now() + 9 * 24 * 3600_000 } // tokens last 10 days
  return token.value
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await authToken()}`, ...init.headers },
    signal: AbortSignal.timeout(15_000),
  })
  const body = (await res.json().catch(() => ({}))) as T & { message?: string }
  if (!res.ok) throw new ShiprocketError(body.message ?? `Shiprocket ${path} failed (${res.status})`)
  return body
}

export type ShiprocketOrderInput = {
  orderNumber: string
  orderDate: string
  pickupLocation?: string
  customer: { name: string; email: string; phone: string; line1: string; line2?: string; city: string; state: string; pincode: string }
  items: { name: string; sku: string; units: number; sellingPrice: number }[]
  paymentMethod: "Prepaid" | "COD"
  subTotal: number
  dimensions: { lengthCm: number; breadthCm: number; heightCm: number; weightKg: number }
}

export async function createShiprocketOrder(o: ShiprocketOrderInput) {
  const [first, ...rest] = o.customer.name.split(" ")
  return call<{ order_id: number; shipment_id: number; status: string; awb_code?: string; courier_name?: string }>("/orders/create/adhoc", {
    method: "POST",
    body: JSON.stringify({
      order_id: o.orderNumber,
      order_date: o.orderDate,
      pickup_location: o.pickupLocation ?? env.SHIPROCKET_PICKUP_LOCATION,
      billing_customer_name: first,
      billing_last_name: rest.join(" ") || ".",
      billing_address: o.customer.line1,
      billing_address_2: o.customer.line2 ?? "",
      billing_city: o.customer.city,
      billing_pincode: o.customer.pincode,
      billing_state: o.customer.state,
      billing_country: "India",
      billing_email: o.customer.email,
      billing_phone: o.customer.phone.replace(/^\+91/, ""),
      shipping_is_billing: true,
      order_items: o.items.map((i) => ({ name: i.name, sku: i.sku, units: i.units, selling_price: i.sellingPrice })),
      payment_method: o.paymentMethod,
      sub_total: o.subTotal,
      length: o.dimensions.lengthCm,
      breadth: o.dimensions.breadthCm,
      height: o.dimensions.heightCm,
      weight: o.dimensions.weightKg,
    }),
  })
}

export async function assignAwb(shipmentId: number) {
  return call<{ awb_assign_status: number; response?: { data?: { awb_code?: string; courier_name?: string } } }>("/courier/assign/awb", {
    method: "POST",
    body: JSON.stringify({ shipment_id: shipmentId }),
  })
}

export async function trackAwb(awb: string) {
  return call<{ tracking_data?: { shipment_status?: number; track_url?: string; etd?: string; shipment_track_activities?: { date: string; activity: string; location: string; "sr-status-label"?: string }[] } }>(
    `/courier/track/awb/${encodeURIComponent(awb)}`
  )
}

export async function checkServiceability(deliveryPincode: string, weightKg: number, cod: boolean, pickupPincode: string) {
  const q = new URLSearchParams({ pickup_postcode: pickupPincode, delivery_postcode: deliveryPincode, weight: String(weightKg), cod: cod ? "1" : "0" })
  return call<{ status: number; data?: { available_courier_companies?: { courier_name: string; etd: string; estimated_delivery_days: string; cod: number }[] } }>(
    `/courier/serviceability/?${q.toString()}`
  )
}

export function shiprocketTrackingUrl(awb: string) {
  return `https://shiprocket.co/tracking/${encodeURIComponent(awb)}`
}
