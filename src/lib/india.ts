export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
  "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal",
] as const

export type IndianState = (typeof INDIAN_STATES)[number]

/** Indian PIN codes are 6 digits and never start with 0. */
export const PIN_CODE_REGEX = /^[1-9][0-9]{5}$/

/** First digit of a PIN maps to a postal region; used as a light sanity check against the chosen state. */
const PIN_REGION_STATES: Record<string, string[]> = {
  "1": ["Delhi", "Haryana", "Punjab", "Himachal Pradesh", "Jammu and Kashmir", "Ladakh", "Chandigarh"],
  "2": ["Uttar Pradesh", "Uttarakhand"],
  "3": ["Rajasthan", "Gujarat", "Dadra and Nagar Haveli and Daman and Diu"],
  "4": ["Maharashtra", "Goa", "Madhya Pradesh", "Chhattisgarh"],
  "5": ["Andhra Pradesh", "Telangana", "Karnataka"],
  "6": ["Kerala", "Tamil Nadu", "Puducherry", "Lakshadweep"],
  "7": ["West Bengal", "Odisha", "Assam", "Arunachal Pradesh", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Sikkim", "Tripura", "Andaman and Nicobar Islands"],
  "8": ["Bihar", "Jharkhand"],
  "9": [], // Army Post Office — any state
}

export function isValidPinCode(pin: string): boolean {
  return PIN_CODE_REGEX.test(pin)
}

export function pinMatchesState(pin: string, state: string): boolean {
  if (!isValidPinCode(pin)) return false
  const states = PIN_REGION_STATES[pin[0]!]
  return !states || states.length === 0 || states.includes(state)
}

/** Accepts 10-digit Indian mobiles with optional +91 / 0 prefix and spaces. Returns +91XXXXXXXXXX or null. */
export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "").replace(/^\+?91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "")
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null
}

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/
