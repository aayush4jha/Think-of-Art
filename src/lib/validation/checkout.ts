import { z } from "zod"
import { INDIAN_STATES, PIN_CODE_REGEX, GSTIN_REGEX, normalizeIndianPhone, pinMatchesState } from "@/lib/india"

export const phoneSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const n = normalizeIndianPhone(v)
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit Indian mobile number" })
      return z.NEVER
    }
    return n
  })

export const addressSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter the recipient's name").max(120),
    phone: phoneSchema,
    line1: z.string().trim().min(4, "Enter house / flat and street").max(200),
    line2: z.string().trim().max(200).optional(),
    landmark: z.string().trim().max(120).optional(),
    city: z.string().trim().min(2, "Enter a city").max(80),
    state: z.enum(INDIAN_STATES, { message: "Choose a state" }),
    postalCode: z.string().trim().regex(PIN_CODE_REGEX, "Enter a valid 6-digit PIN code"),
  })
  .refine((a) => pinMatchesState(a.postalCode, a.state), { message: "This PIN code doesn't match the selected state", path: ["postalCode"] })

export const checkoutSchema = z.object({
  idempotencyKey: z.string().uuid(),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: phoneSchema,
  fullName: z.string().trim().min(2, "Enter your name").max(120),
  shipping: addressSchema,
  billingSameAsShipping: z.boolean(),
  billing: addressSchema.optional(),
  deliveryMethod: z.enum(["standard", "express"]),
  paymentMethod: z.enum(["razorpay", "cod", "test"]),
  note: z.string().trim().max(500).optional(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .refine((v) => !v || GSTIN_REGEX.test(v), "Enter a valid 15-character GSTIN"),
  saveAddress: z.boolean().optional(),
  acceptTerms: z.literal(true, { message: "Please accept the terms to place your order" }),
})

export type CheckoutInput = z.infer<typeof checkoutSchema>
