import { INDIAN_STATES } from "@/lib/india"
import type { SettingsKey } from "@/lib/settings-schema"

/** Field descriptors for the settings forms (plain module so server pages can read it). */
export type FieldType = "text" | "textarea" | "email" | "url" | "number" | "money" | "bool" | "select" | "list" | "image" | "readonly"
export type Desc = { name: string; label: string; type: FieldType; hint?: string; options?: { value: string; label: string }[] }

const states = INDIAN_STATES.map((s) => ({ value: s, label: s }))

export type EditableSettingsKey = SettingsKey

export const SETTINGS_FIELDS: Record<EditableSettingsKey, { title: string; description: string; fields: Desc[] }> = {
  general: {
    title: "Store", description: "Name, contact details and business identity.",
    fields: [
      { name: "site_name", label: "Store name", type: "text" },
      { name: "tagline", label: "Tagline", type: "text" },
      { name: "logo_url", label: "Logo", type: "image", hint: "Optional — the wordmark is used when empty" },
      { name: "support_email", label: "Support email", type: "email" },
      { name: "support_phone", label: "Support phone", type: "text" },
      { name: "whatsapp_number", label: "WhatsApp number", type: "text", hint: "Country code + number, e.g. 919876543210. Empty hides the WhatsApp button." },
      { name: "address", label: "Business / pickup address", type: "textarea", hint: "Include the 6-digit PIN — it's used for courier serviceability checks" },
      { name: "legal_name", label: "Legal entity name", type: "text" },
      { name: "gstin", label: "GSTIN", type: "text" },
    ],
  },
  social: {
    title: "Social", description: "Profiles linked from the footer and structured data.",
    fields: (["instagram", "facebook", "pinterest", "youtube", "x", "linkedin"] as const).map((k) => ({ name: k, label: k === "x" ? "X / Twitter" : k[0]!.toUpperCase() + k.slice(1), type: "text" as const, hint: "Full URL" })),
  },
  seo: {
    title: "SEO", description: "Defaults used when a page has no specific metadata.",
    fields: [
      { name: "default_title", label: "Default title", type: "text" },
      { name: "title_template", label: "Title template", type: "text", hint: "Must include %s, e.g. %s | Think Of Art" },
      { name: "default_description", label: "Default description", type: "textarea" },
      { name: "og_image_url", label: "Default social share image", type: "image" },
    ],
  },
  commerce: {
    title: "Checkout & payments", description: "Payment methods, cash on delivery and order reservations.",
    fields: [
      { name: "currency", label: "Currency", type: "readonly" },
      { name: "razorpay_enabled", label: "Accept online payments (Razorpay)", type: "bool", hint: "Requires Razorpay keys in the environment" },
      { name: "guest_checkout_enabled", label: "Allow guest checkout", type: "bool" },
      { name: "cod_enabled", label: "Offer cash on delivery", type: "bool" },
      { name: "cod_fee_paise", label: "COD fee (₹)", type: "money" },
      { name: "cod_max_order_paise", label: "Maximum order value for COD (₹)", type: "money" },
      { name: "reservation_minutes", label: "Hold stock for unpaid orders (minutes)", type: "number" },
      { name: "return_window_days", label: "Return window (days)", type: "number" },
    ],
  },
  shipping: {
    title: "Shipping", description: "Delivery fees and estimates shown at checkout.",
    fields: [
      { name: "free_shipping_threshold_paise", label: "Free standard shipping above (₹)", type: "money", hint: "0 disables free shipping" },
      { name: "standard_fee_paise", label: "Standard delivery fee (₹)", type: "money" },
      { name: "standard_days_min", label: "Standard: min days", type: "number" },
      { name: "standard_days_max", label: "Standard: max days", type: "number" },
      { name: "express_enabled", label: "Offer express delivery", type: "bool" },
      { name: "express_fee_paise", label: "Express delivery fee (₹)", type: "money" },
      { name: "express_days_min", label: "Express: min days", type: "number" },
      { name: "express_days_max", label: "Express: max days", type: "number" },
    ],
  },
  tax: {
    title: "GST / tax", description: "Confirm rates with your tax advisor. Category overrides are set per category.",
    fields: [
      { name: "enabled", label: "Charge tax", type: "bool" },
      { name: "label", label: "Tax label", type: "text" },
      { name: "prices_include_tax", label: "Prices include tax", type: "bool", hint: "When on, tax is extracted from listed prices" },
      { name: "default_rate_percent", label: "Default rate (%)", type: "number" },
      { name: "seller_state", label: "Seller state (for CGST/SGST vs IGST)", type: "select", options: states },
      { name: "tax_shipping", label: "Charge tax on shipping", type: "bool" },
    ],
  },
  email: {
    title: "Email", description: "Sender identity and who receives admin notifications. Delivery uses the email provider configured in the environment.",
    fields: [
      { name: "from_name", label: "Sender name", type: "text" },
      { name: "reply_to", label: "Reply-to address", type: "email" },
      { name: "admin_notification_emails", label: "Admin notification recipients", type: "list", hint: "Comma separated. Falls back to the support email when empty." },
    ],
  },
  notifications: {
    title: "Notifications", description: "Which events notify the team.",
    fields: [
      { name: "admin_new_order", label: "New orders", type: "bool" },
      { name: "admin_low_stock", label: "Low stock", type: "bool" },
      { name: "admin_new_advisory", label: "New advisory requests", type: "bool" },
    ],
  },
  reviews: {
    title: "Reviews", description: "Review policy for customers.",
    fields: [
      { name: "auto_approve", label: "Publish reviews without moderation", type: "bool" },
      { name: "require_purchase", label: "Only verified buyers can review", type: "bool" },
      { name: "edit_window_days", label: "Customers can edit for (days)", type: "number" },
      { name: "allow_delete", label: "Customers can delete their reviews", type: "bool" },
    ],
  },
}

