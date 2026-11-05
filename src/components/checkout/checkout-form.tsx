"use client"

import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState, useTransition } from "react"
import { Check, CreditCard, FlaskConical, Loader2, Lock, Pencil, Truck, Wallet, Zap } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Field } from "@/components/forms/field"
import { OrderSummaryLines } from "@/components/cart/order-summary"
import { useViewer } from "@/components/providers/viewer-provider"
import { getCheckoutQuote, placeOrder } from "@/server/actions/checkout"
import { INDIAN_STATES, PIN_CODE_REGEX, normalizeIndianPhone, pinMatchesState } from "@/lib/india"
import { formatPrice } from "@/lib/format"
import type { Quote } from "@/lib/pricing"
import { cn } from "@/lib/utils"
import { payWithRazorpay, TestPaymentDialog, type PaymentOutcome } from "./payment-flow"
import type { PaymentInstruction } from "@/server/services/orders"

type Address = { fullName: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; postalCode: string }
type Saved = { id: string; label: string | null; full_name: string; phone: string; line1: string; line2: string | null; landmark: string | null; city: string; state: string; postal_code: string; is_default: boolean }
type Line = { itemId: string; title: string; imageUrl: string | null; quantity: number; unitPricePaise: number }

const EMPTY: Address = { fullName: "", phone: "", line1: "", line2: "", landmark: "", city: "", state: "", postalCode: "" }
const STEPS = ["Contact", "Shipping address", "Delivery", "Payment", "Review"] as const

function addressErrors(a: Address): Record<string, string> {
  const e: Record<string, string> = {}
  if (a.fullName.trim().length < 2) e.fullName = "Enter the recipient's name"
  if (!normalizeIndianPhone(a.phone)) e.phone = "Enter a valid 10-digit mobile number"
  if (a.line1.trim().length < 4) e.line1 = "Enter house / flat and street"
  if (a.city.trim().length < 2) e.city = "Enter a city"
  if (!a.state) e.state = "Choose a state"
  if (!PIN_CODE_REGEX.test(a.postalCode)) e.postalCode = "Enter a valid 6-digit PIN code"
  else if (a.state && !pinMatchesState(a.postalCode, a.state)) e.postalCode = "This PIN code doesn't match the selected state"
  return e
}

export function CheckoutForm(props: {
  initialQuote: Quote
  lines: Line[]
  prefill: { email: string; fullName: string; phone: string }
  savedAddresses: Saved[]
  signedIn: boolean
  methods: { razorpay: boolean; test: boolean; cod: boolean; express: boolean }
  delivery: { standard: [number, number]; express: [number, number]; standardFee: number; expressFee: number }
  siteName: string
  idempotencyKey: string
}) {
  const router = useRouter()
  const viewer = useViewer()
  const [step, setStep] = useState(0)
  const [contact, setContact] = useState(props.prefill)
  const defaultSaved = props.savedAddresses.find((a) => a.is_default) ?? props.savedAddresses[0]
  const [savedId, setSavedId] = useState<string | "new">(defaultSaved?.id ?? "new")
  const [address, setAddress] = useState<Address>(EMPTY)
  const [saveAddress, setSaveAddress] = useState(true)
  const [deliveryMethod, setDelivery] = useState<"standard" | "express">("standard")
  const [paymentMethod, setPayment] = useState<"razorpay" | "cod" | "test">(props.methods.razorpay ? "razorpay" : props.methods.test ? "test" : "cod")
  const [note, setNote] = useState("")
  const [gstin, setGstin] = useState("")
  const [terms, setTerms] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [quote, setQuote] = useState(props.initialQuote)
  const [quoting, startQuote] = useTransition()
  const [placing, setPlacing] = useState(false)
  const [testPay, setTestPay] = useState<{ instruction: Extract<PaymentInstruction, { kind: "test" }>; orderId: string; token: string | null } | null>(null)

  const shipping: Address = useMemo(() => {
    if (savedId === "new") return address
    const s = props.savedAddresses.find((a) => a.id === savedId)
    return s ? { fullName: s.full_name, phone: s.phone, line1: s.line1, line2: s.line2 ?? "", landmark: s.landmark ?? "", city: s.city, state: s.state, postalCode: s.postal_code } : address
  }, [savedId, address, props.savedAddresses])

  // Authoritative totals always come from the server
  useEffect(() => {
    startQuote(async () => {
      const res = await getCheckoutQuote({ state: shipping.state || null, deliveryMethod, paymentMethod, email: contact.email || null })
      if (res.ok) setQuote(res.data)
    })
  }, [shipping.state, deliveryMethod, paymentMethod, contact.email])

  const validate = (s: number): boolean => {
    let e: Record<string, string> = {}
    if (s === 0) {
      if (!/^\S+@\S+\.\S+$/.test(contact.email)) e.email = "Enter a valid email address"
      if (contact.fullName.trim().length < 2) e.fullName = "Enter your name"
      if (!normalizeIndianPhone(contact.phone)) e.phone = "Enter a valid 10-digit mobile number"
    }
    if (s === 1) e = addressErrors(shipping)
    if (s === 3 && paymentMethod === "cod" && !quote.codAvailable) e.payment = "Cash on delivery isn't available for this order"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const next = (s: number) => {
    if (!validate(s)) return
    if (s === 0 && savedId === "new" && !address.fullName) setAddress((a) => ({ ...a, fullName: contact.fullName, phone: contact.phone }))
    setStep(s + 1)
  }

  const finish = (orderId: string, token: string | null, outcome: PaymentOutcome) => {
    if (outcome.status === "paid") {
      void viewer.refresh()
      router.push(`/orders/${orderId}?placed=1${token ? `&token=${token}` : ""}`)
    } else if (outcome.status === "failed") {
      toast.error(outcome.message)
      router.push(`/orders/${orderId}?payment=failed${token ? `&token=${token}` : ""}`)
    } else {
      toast("Payment not completed. Your artwork is reserved for a short while — you can pay from the order page.")
      router.push(`/orders/${orderId}${token ? `?token=${token}` : ""}`)
    }
  }

  const submit = async () => {
    if (![0, 1, 3].every((s) => validate(s))) return
    if (!terms) return setErrors({ terms: "Please accept the terms to place your order" })
    setPlacing(true)
    const s = shipping
    const res = await placeOrder({
      idempotencyKey: props.idempotencyKey,
      email: contact.email,
      phone: contact.phone,
      fullName: contact.fullName,
      shipping: { fullName: s.fullName, phone: s.phone, line1: s.line1, line2: s.line2 || undefined, landmark: s.landmark || undefined, city: s.city, state: s.state, postalCode: s.postalCode },
      billingSameAsShipping: true,
      deliveryMethod,
      paymentMethod,
      note: note || undefined,
      gstin: gstin || undefined,
      saveAddress: props.signedIn && savedId === "new" && saveAddress,
      acceptTerms: true,
    })
    if (!res.ok) {
      setPlacing(false)
      toast.error(res.error)
      return
    }
    const { orderId, accessToken, payment } = res.data
    void viewer.refresh()
    if (payment.kind === "cod") return finish(orderId, accessToken, { status: "paid" })
    if (payment.kind === "test") {
      setTestPay({ instruction: payment, orderId, token: accessToken })
      return
    }
    try {
      const outcome = await payWithRazorpay(payment, orderId, accessToken, props.siteName)
      finish(orderId, accessToken, outcome)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Payment window failed to open")
      finish(orderId, accessToken, { status: "dismissed" })
    }
  }

  const setA = (k: keyof Address) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setAddress((a) => ({ ...a, [k]: k === "postalCode" ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value }))
  const days = (r: [number, number]) => `${r[0]}–${r[1]} days after dispatch`

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_400px]">
      <div className="space-y-4">
        {/* 1. Contact */}
        <section className="border border-hairline bg-white p-5 sm:p-7">
          <StepHeader step={step} onEdit={setStep} i={0} />
          {step > 0 && <p className="mt-3 pl-10 text-sm text-stone">{contact.fullName} · {contact.email} · {contact.phone}</p>}
          {step === 0 && (
            <div className="mt-6 space-y-4">
              {!props.signedIn && (
                <p className="text-sm text-stone">Have an account? <Link href="/login?next=/checkout" className="link-underline text-ink">Sign in</Link> for faster checkout, or continue as a guest.</p>
              )}
              <Field id="email" label="Email" required error={errors.email}>
                <Input id="email" type="email" autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} aria-invalid={!!errors.email} readOnly={props.signedIn} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="fullName" label="Full name" required error={errors.fullName}>
                  <Input id="fullName" autoComplete="name" value={contact.fullName} onChange={(e) => setContact({ ...contact, fullName: e.target.value })} aria-invalid={!!errors.fullName} />
                </Field>
                <Field id="phone" label="Mobile number" required error={errors.phone} hint="For delivery updates">
                  <Input id="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="98765 43210" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} aria-invalid={!!errors.phone} />
                </Field>
              </div>
              <Button onClick={() => next(0)} className="w-full sm:w-auto">Continue to shipping</Button>
            </div>
          )}
        </section>

        {/* 2. Address */}
        <section className="border border-hairline bg-white p-5 sm:p-7">
          <StepHeader step={step} onEdit={setStep} i={1} />
          {step > 1 && <p className="mt-3 pl-10 text-sm text-stone">{shipping.fullName}, {[shipping.line1, shipping.city, shipping.state, shipping.postalCode].join(", ")}</p>}
          {step === 1 && (
            <div className="mt-6 space-y-5">
              {props.savedAddresses.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Saved addresses">
                  {props.savedAddresses.map((a) => (
                    <button key={a.id} type="button" role="radio" aria-checked={savedId === a.id} onClick={() => setSavedId(a.id)} className={cn("border p-4 text-left text-sm", savedId === a.id ? "border-ink ring-1 ring-ink" : "border-hairline hover:border-ink/50")}>
                      <p className="font-medium">{a.label ?? "Address"}{a.is_default && <span className="ml-2 text-xs text-stone">Default</span>}</p>
                      <p className="mt-1 text-stone">{a.full_name}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />{a.city}, {a.state} {a.postal_code}</p>
                    </button>
                  ))}
                  <button type="button" role="radio" aria-checked={savedId === "new"} onClick={() => setSavedId("new")} className={cn("border border-dashed p-4 text-left text-sm", savedId === "new" ? "border-ink" : "border-hairline")}>+ Use a new address</button>
                </div>
              )}
              {savedId === "new" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="a-name" label="Recipient name" required error={errors.fullName}><Input id="a-name" autoComplete="shipping name" value={address.fullName} onChange={setA("fullName")} aria-invalid={!!errors.fullName} /></Field>
                  <Field id="a-phone" label="Recipient mobile" required error={errors.phone}><Input id="a-phone" type="tel" autoComplete="shipping tel" value={address.phone} onChange={setA("phone")} aria-invalid={!!errors.phone} /></Field>
                  <Field id="a-line1" label="House / flat, building, street" required error={errors.line1} className="sm:col-span-2"><Input id="a-line1" autoComplete="shipping address-line1" value={address.line1} onChange={setA("line1")} aria-invalid={!!errors.line1} /></Field>
                  <Field id="a-line2" label="Area / locality"><Input id="a-line2" autoComplete="shipping address-line2" value={address.line2} onChange={setA("line2")} /></Field>
                  <Field id="a-landmark" label="Landmark"><Input id="a-landmark" value={address.landmark} onChange={setA("landmark")} /></Field>
                  <Field id="a-pin" label="PIN code" required error={errors.postalCode}><Input id="a-pin" inputMode="numeric" autoComplete="shipping postal-code" value={address.postalCode} onChange={setA("postalCode")} aria-invalid={!!errors.postalCode} /></Field>
                  <Field id="a-city" label="City" required error={errors.city}><Input id="a-city" autoComplete="shipping address-level2" value={address.city} onChange={setA("city")} aria-invalid={!!errors.city} /></Field>
                  <Field id="a-state" label="State" required error={errors.state} className="sm:col-span-2">
                    <select id="a-state" autoComplete="shipping address-level1" value={address.state} onChange={setA("state")} aria-invalid={!!errors.state} className="h-11 w-full border border-input bg-white px-3 text-sm">
                      <option value="">Select state</option>
                      {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </Field>
                  {props.signedIn && (
                    <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox checked={saveAddress} onCheckedChange={(c) => setSaveAddress(c === true)} /> Save this address to my account</label>
                  )}
                </div>
              )}
              <Button onClick={() => next(1)}>Continue to delivery</Button>
            </div>
          )}
        </section>

        {/* 3. Delivery */}
        <section className="border border-hairline bg-white p-5 sm:p-7">
          <StepHeader step={step} onEdit={setStep} i={2} />
          {step > 2 && <p className="mt-3 pl-10 text-sm text-stone">{deliveryMethod === "express" ? "Express" : "Standard"} delivery</p>}
          {step === 2 && (
            <div className="mt-6 space-y-3" role="radiogroup" aria-label="Delivery method">
              {([
                ["standard", Truck, "Standard insured delivery", days(props.delivery.standard), quote.freeShippingRemainingPaise === 0 ? "Free" : formatPrice(props.delivery.standardFee)],
                ...(props.methods.express ? [["express", Zap, "Express insured delivery", days(props.delivery.express), formatPrice(props.delivery.expressFee)]] : []),
              ] as [string, typeof Truck, string, string, string][]).map(([v, Icon, label, eta, price]) => (
                <button key={v} type="button" role="radio" aria-checked={deliveryMethod === v} onClick={() => setDelivery(v as "standard" | "express")} className={cn("flex w-full items-center gap-4 border p-4 text-left", deliveryMethod === v ? "border-ink ring-1 ring-ink" : "border-hairline hover:border-ink/50")}>
                  <Icon className="size-5 text-stone" strokeWidth={1.6} />
                  <span className="flex-1"><span className="block text-sm font-medium">{label}</span><span className="text-xs text-stone">{eta}</span></span>
                  <span className="text-sm font-medium">{price}</span>
                </button>
              ))}
              <Button onClick={() => next(2)} className="mt-2">Continue to payment</Button>
            </div>
          )}
        </section>

        {/* 4. Payment */}
        <section className="border border-hairline bg-white p-5 sm:p-7">
          <StepHeader step={step} onEdit={setStep} i={3} />
          {step > 3 && <p className="mt-3 pl-10 text-sm text-stone">{paymentMethod === "cod" ? "Cash on delivery" : paymentMethod === "test" ? "Test payment" : "UPI, card, net banking or wallet"}</p>}
          {step === 3 && (
            <div className="mt-6 space-y-3" role="radiogroup" aria-label="Payment method">
              {props.methods.razorpay && (
                <PayOption on={paymentMethod === "razorpay"} onClick={() => setPayment("razorpay")} icon={CreditCard} title="Pay online" desc="UPI, credit & debit cards, net banking and wallets — secured by Razorpay" />
              )}
              {props.methods.test && (
                <PayOption on={paymentMethod === "test"} onClick={() => setPayment("test")} icon={FlaskConical} title="Test payment (no money moves)" desc="Development mode: simulates a successful or failed online payment" badge="TEST MODE" />
              )}
              {props.methods.cod && (
                <PayOption on={paymentMethod === "cod"} onClick={() => setPayment("cod")} icon={Wallet} title="Cash on delivery" desc={quote.codAvailable ? "Pay when your artwork arrives. A small handling fee applies." : "Not available for this order value"} disabled={!quote.codAvailable} />
              )}
              {errors.payment && <p className="text-xs text-destructive" role="alert">{errors.payment}</p>}
              <Button onClick={() => next(3)} className="mt-2">Review order</Button>
            </div>
          )}
        </section>

        {/* 5. Review */}
        <section className="border border-hairline bg-white p-5 sm:p-7">
          <StepHeader step={step} onEdit={setStep} i={4} />
          {step === 4 && (
            <div className="mt-6 space-y-5">
              <Field id="note" label="Note for our team" hint="Optional — e.g. gift message or delivery instructions">
                <Textarea id="note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <Field id="gstin" label="GSTIN for a business invoice" hint="Optional">
                <Input id="gstin" value={gstin} maxLength={15} onChange={(e) => setGstin(e.target.value.toUpperCase())} />
              </Field>
              <label className="flex items-start gap-2.5 text-sm">
                <Checkbox checked={terms} onCheckedChange={(c) => setTerms(c === true)} className="mt-0.5" aria-invalid={!!errors.terms} />
                <span>I agree to the <Link href="/terms-and-conditions" target="_blank" className="link-underline">terms</Link>, <Link href="/returns-policy" target="_blank" className="link-underline">return policy</Link> and <Link href="/privacy-policy" target="_blank" className="link-underline">privacy policy</Link>.</span>
              </label>
              {errors.terms && <p className="text-xs text-destructive" role="alert">{errors.terms}</p>}
              <Button size="lg" className="w-full" onClick={submit} disabled={placing || quoting}>
                {placing ? <Loader2 className="animate-spin" /> : <Lock className="size-4" />}
                {paymentMethod === "cod" ? `Place order · ${formatPrice(quote.totalPaise)}` : `Pay ${formatPrice(quote.totalPaise)}`}
              </Button>
              <p className="text-center text-xs text-stone">Your payment is verified on our servers before the order is confirmed.</p>
            </div>
          )}
        </section>
      </div>

      <aside className="h-fit border border-hairline bg-white p-6 lg:sticky lg:top-[150px]">
        <h2 className="font-display text-2xl">Order summary</h2>
        <ul className="mt-5 space-y-4">
          {props.lines.map((l) => (
            <li key={l.itemId} className="flex gap-3">
              <span className="art-frame relative size-16 shrink-0">{l.imageUrl && <Image src={l.imageUrl} alt="" fill sizes="64px" className="object-contain p-1.5" />}</span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block truncate font-medium">{l.title}</span>
                {l.quantity > 1 && <span className="block text-xs text-stone">Qty {l.quantity}</span>}
              </span>
              <span className="text-sm tabular-nums">{formatPrice(l.unitPricePaise * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className={cn("mt-5 border-t border-hairline pt-5 transition-opacity", quoting && "opacity-50")}>
          <OrderSummaryLines quote={quote} />
        </div>
        {quote.couponError && <p className="mt-3 text-xs text-vermilion">{quote.couponError} <Link href="/cart" className="underline">Edit cart</Link></p>}
      </aside>

      <TestPaymentDialog
        open={!!testPay}
        instruction={testPay?.instruction ?? null}
        orderId={testPay?.orderId ?? null}
        accessToken={testPay?.token ?? null}
        onResult={(o) => {
          const t = testPay!
          setTestPay(null)
          finish(t.orderId, t.token, o)
        }}
      />
    </div>
  )
}

function StepHeader({ i, step, onEdit }: { i: number; step: number; onEdit: (i: number) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <h2 className="flex items-center gap-3 font-display text-2xl">
        <span className={cn("grid size-7 place-items-center rounded-full border text-xs font-sans", step > i ? "border-ink bg-ink text-paper" : step === i ? "border-ink" : "border-hairline text-stone")}>
          {step > i ? <Check className="size-3.5" /> : i + 1}
        </span>
        <span className={cn(step < i && "text-stone")}>{STEPS[i]}</span>
      </h2>
      {step > i && (
        <button type="button" onClick={() => onEdit(i)} className="inline-flex items-center gap-1 text-xs font-medium underline-offset-4 hover:underline"><Pencil className="size-3" /> Edit</button>
      )}
    </div>
  )
}

function PayOption({ on, onClick, icon: Icon, title, desc, badge, disabled }: { on: boolean; onClick: () => void; icon: typeof CreditCard; title: string; desc: string; badge?: string; disabled?: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={on} disabled={disabled} onClick={onClick} className={cn("flex w-full items-start gap-4 border p-4 text-left disabled:opacity-50", on ? "border-ink ring-1 ring-ink" : "border-hairline hover:border-ink/50")}>
      <Icon className="mt-0.5 size-5 text-stone" strokeWidth={1.6} />
      <span className="flex-1">
        <span className="flex items-center gap-2 text-sm font-medium">{title}{badge && <span className="bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-warning">{badge}</span>}</span>
        <span className="text-xs text-stone">{desc}</span>
      </span>
    </button>
  )
}
