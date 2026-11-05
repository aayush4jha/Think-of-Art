import "server-only"
import { AuthError } from "@/server/auth"
import { RateLimitError } from "@/server/services/rate-limit"
import { fail, type ActionResult } from "@/lib/action-result"

/** Map known errors to safe user-facing messages; log the rest. */
export function toActionError(err: unknown, fallback = "Something went wrong. Please try again."): ActionResult<never> {
  if (err instanceof AuthError || err instanceof RateLimitError) return fail(err.message)
  if (err instanceof UserFacingError) return fail(err.message)
  console.error("[action]", err)
  return fail(fallback)
}

/** Errors whose message is safe to show to the user. */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "UserFacingError"
  }
}

/** Translate database exceptions raised by our SQL functions. */
export function mapDbError(message: string | undefined): string | null {
  if (!message) return null
  const [code, detail] = message.split(":", 2)
  switch (code) {
    case "OUT_OF_STOCK":
      return `Sorry — "${detail?.trim()}" has just sold out.`
    case "UNAVAILABLE":
      return `"${detail?.trim()}" is no longer available.`
    case "QUANTITY_LIMIT":
      return `You can only buy a limited number of "${detail?.trim()}".`
    case "PRICE_CHANGED":
      return `The price of "${detail?.trim()}" has changed. Please review your cart.`
    case "COUPON_INVALID":
      return "This coupon is not valid."
    case "COUPON_EXHAUSTED":
      return "This coupon has reached its usage limit."
    case "COUPON_USER_LIMIT":
      return "You have already used this coupon."
    case "COUPON_FIRST_ORDER_ONLY":
      return "This coupon is only valid on your first order."
    case "EMPTY_CART":
      return "Your cart is empty."
    case "CANCEL_NOT_ALLOWED":
      return detail?.trim() || "This order can no longer be cancelled."
    case "INVALID_TRANSITION":
      return `That status change is not allowed (${detail?.trim()}).`
    case "FORBIDDEN":
      return detail?.trim() || "You do not have permission to do that."
    case "REVIEW_EDIT_WINDOW_CLOSED":
      return detail?.trim() || "This review can no longer be edited."
    case "NOTHING_TO_PAY":
      return "There are no eligible earnings to pay out yet."
    case "APPLICATION_ALREADY_REVIEWED":
      return "This application has already been reviewed."
    default:
      return null
  }
}
