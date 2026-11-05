import { z } from "zod"

const optionalText = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : null))
const rupeesToPaise = z.coerce.number().positive("Enter a price").max(100_000_000).transform((r) => Math.round(r * 100))

export const artworkImageSchema = z.object({
  id: z.string().uuid().optional(),
  path: z.string().max(300).nullable(),
  url: z.string().url().max(600),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  alt: z.string().trim().max(200),
})

export const artworkInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z.string().trim().min(2, "Enter a title").max(160),
    categoryId: z.string().uuid("Choose a category"),
    subcategoryId: z.string().uuid().optional().nullable(),
    description: optionalText(5000),
    priceRupees: rupeesToPaise,
    salePriceRupees: z.union([z.literal(""), z.null(), rupeesToPaise]).optional().transform((v) => (typeof v === "number" ? v : null)),
    editionType: z.enum(["original", "limited_edition", "open_edition"]),
    editionSize: z.coerce.number().int().positive().max(100000).optional().nullable(),
    editionNumber: optionalText(40),
    material: optionalText(160),
    widthCm: z.coerce.number().positive("Enter the width").max(2000),
    heightCm: z.coerce.number().positive("Enter the height").max(2000),
    depthCm: z.coerce.number().min(0).max(2000).optional().nullable(),
    weightKg: z.coerce.number().min(0).max(5000).optional().nullable(),
    orientation: z.enum(["portrait", "landscape", "square", "panoramic"]).optional(),
    yearCreated: z.coerce.number().int().min(1000).max(2100).optional().nullable(),
    isFramed: z.boolean(),
    framingDetails: optionalText(500),
    readyToHang: z.boolean(),
    hasCertificate: z.boolean(),
    authenticityDetails: optionalText(1000),
    shippingDetails: optionalText(1000),
    shipsInDays: z.coerce.number().int().min(0).max(90),
    stockQuantity: z.coerce.number().int().min(0).max(100000),
    maxPerOrder: z.coerce.number().int().min(1).max(100),
    lowStockThreshold: z.coerce.number().int().min(0).max(1000),
    termIds: z.array(z.string().uuid()).max(40),
    images: z.array(artworkImageSchema).max(12),
    // Publishing & merchandising
    status: z.enum(["draft", "published", "unpublished", "archived"]).optional(),
    isFeatured: z.boolean().optional(),
    isBestseller: z.boolean().optional(),
    isTrending: z.boolean().optional(),
    seoTitle: optionalText(160),
    seoDescription: optionalText(320),
    sku: optionalText(40),
  })
  .refine((d) => d.salePriceRupees == null || d.salePriceRupees < d.priceRupees, { message: "Sale price must be lower than the price", path: ["salePriceRupees"] })
  .refine((d) => d.editionType !== "original" || d.stockQuantity <= 1, { message: "An original can only have a stock of 0 or 1", path: ["stockQuantity"] })
  .refine((d) => d.editionType !== "limited_edition" || (d.editionSize ?? 0) > 0, { message: "Enter the edition size", path: ["editionSize"] })

export type ArtworkInput = z.infer<typeof artworkInputSchema>

export function deriveOrientation(w: number, h: number): "portrait" | "landscape" | "square" | "panoramic" {
  const r = w / h
  if (r >= 2) return "panoramic"
  if (r > 1.08) return "landscape"
  if (r < 0.93) return "portrait"
  return "square"
}
