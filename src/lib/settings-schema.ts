import { z } from "zod"

const money = z.number().int().min(0)

export const settingsSchemas = {
  general: z.object({
    site_name: z.string().min(1).max(80),
    tagline: z.string().max(200),
    logo_url: z.string().url().nullable(),
    support_email: z.string().email(),
    support_phone: z.string().max(30),
    whatsapp_number: z.string().max(20),
    address: z.string().max(500),
    legal_name: z.string().max(200),
    gstin: z.string().max(15),
  }),
  social: z.object({
    instagram: z.string().max(300),
    facebook: z.string().max(300),
    pinterest: z.string().max(300),
    youtube: z.string().max(300),
    x: z.string().max(300),
    linkedin: z.string().max(300),
  }),
  seo: z.object({
    default_title: z.string().min(1).max(120),
    title_template: z.string().includes("%s").max(120),
    default_description: z.string().max(320),
    og_image_url: z.string().url().nullable(),
  }),
  commerce: z.object({
    currency: z.literal("INR"),
    guest_checkout_enabled: z.boolean(),
    cod_enabled: z.boolean(),
    cod_fee_paise: money,
    cod_max_order_paise: money,
    reservation_minutes: z.number().int().min(10).max(120),
    return_window_days: z.number().int().min(0).max(60),
    razorpay_enabled: z.boolean(),
  }),
  shipping: z.object({
    free_shipping_threshold_paise: money,
    standard_fee_paise: money,
    express_enabled: z.boolean(),
    express_fee_paise: money,
    standard_days_min: z.number().int().min(0).max(60),
    standard_days_max: z.number().int().min(0).max(60),
    express_days_min: z.number().int().min(0).max(60),
    express_days_max: z.number().int().min(0).max(60),
  }),
  tax: z.object({
    enabled: z.boolean(),
    label: z.string().min(1).max(20),
    prices_include_tax: z.boolean(),
    default_rate_percent: z.number().min(0).max(100),
    seller_state: z.string().min(2).max(60),
    tax_shipping: z.boolean(),
  }),
  email: z.object({
    from_name: z.string().min(1).max(80),
    reply_to: z.string().email(),
    admin_notification_emails: z.array(z.string().email()).max(10),
  }),
  notifications: z.object({
    admin_new_order: z.boolean(),
    admin_low_stock: z.boolean(),
    admin_new_advisory: z.boolean(),
  }),
  reviews: z.object({
    auto_approve: z.boolean(),
    edit_window_days: z.number().int().min(0).max(365),
    allow_delete: z.boolean(),
    require_purchase: z.boolean(),
  }),
} as const

export type SettingsKey = keyof typeof settingsSchemas
export type Settings = { [K in SettingsKey]: z.infer<(typeof settingsSchemas)[K]> }

export const PUBLIC_SETTINGS_KEYS: SettingsKey[] = ["general", "social", "seo", "commerce", "shipping", "tax", "reviews"]

export const DEFAULT_SETTINGS: Settings = {
  general: {
    site_name: "Think Of Art",
    tagline: "Original art, made to be lived with",
    logo_url: null,
    support_email: "care@thinkofart.in",
    support_phone: "",
    whatsapp_number: "",
    address: "",
    legal_name: "",
    gstin: "",
  },
  social: { instagram: "", facebook: "", pinterest: "", youtube: "", x: "", linkedin: "" },
  seo: {
    default_title: "Think Of Art — Buy Original Paintings & Art Online in India",
    title_template: "%s | Think Of Art",
    default_description:
      "Discover and collect original paintings and limited-edition prints. Every original ships with a certificate of authenticity and insured delivery across India.",
    og_image_url: null,
  },
  commerce: {
    currency: "INR",
    guest_checkout_enabled: true,
    cod_enabled: true,
    cod_fee_paise: 5000,
    cod_max_order_paise: 5_000_000,
    reservation_minutes: 30,
    return_window_days: 7,
    razorpay_enabled: true,
  },
  shipping: {
    free_shipping_threshold_paise: 500_000,
    standard_fee_paise: 49_900,
    express_enabled: true,
    express_fee_paise: 129_900,
    standard_days_min: 5,
    standard_days_max: 9,
    express_days_min: 2,
    express_days_max: 4,
  },
  tax: {
    enabled: true,
    label: "GST",
    prices_include_tax: true,
    default_rate_percent: 5,
    seller_state: "Maharashtra",
    tax_shipping: false,
  },
  email: { from_name: "Think Of Art", reply_to: "care@thinkofart.in", admin_notification_emails: [] },
  notifications: { admin_new_order: true, admin_low_stock: true, admin_new_advisory: true },
  reviews: { auto_approve: false, edit_window_days: 30, allow_delete: true, require_purchase: true },
}

/** Merge a stored JSON value over defaults and validate; invalid values fall back to defaults. */
export function parseSetting<K extends SettingsKey>(key: K, value: unknown): Settings[K] {
  const merged = { ...DEFAULT_SETTINGS[key], ...(value && typeof value === "object" ? value : {}) }
  const result = settingsSchemas[key].safeParse(merged)
  if (!result.success) {
    console.warn(`[settings] invalid value for "${key}", using defaults`, result.error.issues)
    return DEFAULT_SETTINGS[key]
  }
  return result.data as Settings[K]
}
