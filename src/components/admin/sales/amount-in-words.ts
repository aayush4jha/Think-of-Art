const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"]
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]

function belowThousand(n: number): string {
  const h = Math.floor(n / 100)
  const r = n % 100
  const t = r < 20 ? ONES[r]! : `${TENS[Math.floor(r / 10)]}${r % 10 ? ` ${ONES[r % 10]}` : ""}`
  return [h ? `${ONES[h]} Hundred` : "", t].filter(Boolean).join(" ")
}

/** Indian numbering: ₹1,23,45,678.50 → "Rupees One Crore Twenty Three Lakh … and Fifty Paise Only". */
export function amountInWords(paise: number): string {
  const rupees = Math.floor(paise / 100)
  const p = Math.round(paise % 100)
  const parts: string[] = []
  const crore = Math.floor(rupees / 1e7)
  const lakh = Math.floor((rupees % 1e7) / 1e5)
  const thousand = Math.floor((rupees % 1e5) / 1e3)
  const rest = rupees % 1e3
  if (crore) parts.push(`${amountInWordsInt(crore)} Crore`)
  if (lakh) parts.push(`${belowThousand(lakh)} Lakh`)
  if (thousand) parts.push(`${belowThousand(thousand)} Thousand`)
  if (rest) parts.push(belowThousand(rest))
  const words = parts.length ? parts.join(" ") : "Zero"
  return `Rupees ${words}${p ? ` and ${belowThousand(p)} Paise` : ""} Only`
}

function amountInWordsInt(n: number): string {
  return amountInWords(n * 100).replace(/^Rupees /, "").replace(/ Only$/, "")
}
