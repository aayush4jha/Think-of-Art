import type { Database } from "@/types/database"

type OrderStatus = Database["public"]["Enums"]["order_status"]

/** Forward fulfilment transitions — mirrors update_order_status() in SQL. */
export const NEXT_STATUSES: Partial<Record<OrderStatus, OrderStatus[]>> = {
  confirmed: ["processing", "packed", "shipped"],
  processing: ["packed", "shipped"],
  packed: ["shipped"],
  shipped: ["out_for_delivery", "delivered", "returned"],
  out_for_delivery: ["delivered", "returned"],
  delivered: ["returned"],
}

export const CANCELLABLE: OrderStatus[] = ["pending_payment", "confirmed", "processing", "packed"]
