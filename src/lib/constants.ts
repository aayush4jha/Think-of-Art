import type { Database } from "@/types/database"

type Enums = Database["public"]["Enums"]

export const EDITION_LABELS: Record<Enums["edition_type"], string> = {
  original: "Original",
  limited_edition: "Limited edition",
  open_edition: "Print",
}

export const ORIENTATION_LABELS: Record<Enums["orientation"], string> = {
  portrait: "Portrait",
  landscape: "Landscape",
  square: "Square",
  panoramic: "Panoramic",
}

export const SIZE_LABELS: Record<string, string> = {
  small: "Small · up to 60 cm",
  medium: "Medium · 60–120 cm",
  large: "Large · over 120 cm",
}

export const SORT_OPTIONS = [
  { value: "recommended", label: "Recommended" },
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "popular", label: "Most popular" },
  { value: "bestselling", label: "Bestselling" },
] as const

export type SortOption = (typeof SORT_OPTIONS)[number]["value"]

export const ORDER_STATUS_LABELS: Record<Enums["order_status"], string> = {
  pending_payment: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Processing",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
  payment_failed: "Payment failed",
  expired: "Expired",
}

export const PAYMENT_STATUS_LABELS: Record<Enums["payment_status"], string> = {
  unpaid: "Unpaid",
  pending: "Pay on delivery",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
}

export const PAYMENT_METHOD_LABELS: Record<Enums["payment_method"], string> = {
  razorpay: "Online payment",
  cod: "Cash on delivery",
  test: "Test payment",
}

/** Customer-facing tracking steps, in order. */
export const TRACKING_STEPS: { status: Enums["order_status"]; label: string }[] = [
  { status: "pending_payment", label: "Order placed" },
  { status: "confirmed", label: "Payment confirmed" },
  { status: "processing", label: "Processing" },
  { status: "packed", label: "Packed" },
  { status: "shipped", label: "Shipped" },
  { status: "out_for_delivery", label: "Out for delivery" },
  { status: "delivered", label: "Delivered" },
]

export const ARTWORK_STATUS_LABELS: Record<Enums["artwork_status"], string> = {
  draft: "Draft",
  published: "Published",
  unpublished: "Unpublished",
  archived: "Archived",
}

export const ROOM_TYPES = ["Living room", "Bedroom", "Dining room", "Study / office", "Entryway", "Hallway", "Hospitality / commercial", "Other"] as const

export const INTERIOR_STYLES = ["Modern", "Minimal", "Traditional Indian", "Scandinavian", "Industrial", "Eclectic", "Bohemian", "Classic", "Not sure"] as const

export const ARTWORK_INQUIRY_TOPICS = ["Availability", "More photos", "Framing", "Shipping", "Commission a similar work", "Other"] as const
