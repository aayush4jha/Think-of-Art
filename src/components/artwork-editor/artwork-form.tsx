"use client"

import { useRouter } from "next/navigation"
import { useMemo, useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Field } from "@/components/forms/field"
import { ImageUploader, type UploadedImage } from "@/components/forms/image-uploader"
import { ARTWORK_STATUS_LABELS } from "@/lib/constants"
import { deriveOrientation } from "@/lib/validation/artwork"
import type { ArtworkFormOptions, EditorArtwork } from "@/server/queries/editor"
import type { ActionResult } from "@/lib/action-result"
import { cn } from "@/lib/utils"

type SaveAction = (payload: unknown) => Promise<ActionResult<{ id: string; slug: string; status: string }>>

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-b border-hairline py-8 lg:grid-cols-[240px_1fr]">
      <div>
        <h2 className="font-display text-xl">{title}</h2>
        {description && <p className="mt-1 text-sm text-stone">{description}</p>}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  )
}

function TermPicker({ terms, selected, onToggle }: { terms: { id: string; name: string; hex_color?: string | null }[]; selected: Set<string>; onToggle: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {terms.map((t) => {
        const on = selected.has(t.id)
        return (
          <button key={t.id} type="button" aria-pressed={on} onClick={() => onToggle(t.id)} className={cn("inline-flex h-8 items-center gap-1.5 border px-3 text-xs", on ? "border-ink bg-ink text-paper" : "border-hairline bg-white hover:border-ink")}>
            {t.hex_color && <span className="size-3 rounded-full border border-black/10" style={{ background: t.hex_color }} />}
            {t.name}
          </button>
        )
      })}
    </div>
  )
}

export function ArtworkForm({ options, initial, action, afterSavePath }: {
  options: ArtworkFormOptions
  initial?: EditorArtwork | null
  action: SaveAction
  afterSavePath: (id: string) => string
}) {
  const router = useRouter()
  const a = initial?.artwork
  const [pending, start] = useTransition()
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [images, setImages] = useState<UploadedImage[]>(initial?.images ?? [])
  const [terms, setTerms] = useState<Set<string>>(new Set(initial?.termIds ?? []))
  const [v, setV] = useState({
    title: a?.title ?? "",
    categoryId: a?.category_id ?? "",
    subcategoryId: a?.subcategory_id ?? "",
    description: a?.description ?? "",
    priceRupees: a ? String(a.price_paise / 100) : "",
    salePriceRupees: a?.sale_price_paise ? String(a.sale_price_paise / 100) : "",
    editionType: a?.edition_type ?? "original",
    editionSize: a?.edition_size ? String(a.edition_size) : "",
    editionNumber: a?.edition_number ?? "",
    material: a?.material ?? "",
    widthCm: a ? String(a.width_cm) : "",
    heightCm: a ? String(a.height_cm) : "",
    depthCm: a?.depth_cm ? String(a.depth_cm) : "",
    weightKg: a?.weight_kg ? String(a.weight_kg) : "",
    yearCreated: a?.year_created ? String(a.year_created) : "",
    isFramed: a?.is_framed ?? false,
    framingDetails: a?.framing_details ?? "",
    readyToHang: a?.ready_to_hang ?? false,
    hasCertificate: a?.has_certificate ?? true,
    authenticityDetails: a?.authenticity_details ?? "",
    shippingDetails: a?.shipping_details ?? "",
    shipsInDays: String(a?.ships_in_days ?? 5),
    stockQuantity: String(a?.stock_quantity ?? 1),
    maxPerOrder: String(a?.max_per_order ?? 1),
    lowStockThreshold: String(a?.low_stock_threshold ?? 1),
    status: a?.status ?? "draft",
    isFeatured: a?.is_featured ?? false,
    isBestseller: a?.is_bestseller ?? false,
    isTrending: a?.is_trending ?? false,
    seoTitle: a?.seo_title ?? "",
    seoDescription: a?.seo_description ?? "",
    sku: a?.sku ?? "",
  })
  const set = <K extends keyof typeof v>(k: K) => (val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }))
  const text = (k: keyof typeof v) => ({
    id: `aw-${k}`,
    value: String(v[k] ?? ""),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value })),
    "aria-invalid": errors[k] ? true : undefined,
  })
  const subcats = useMemo(() => options.categories.find((c) => c.id === v.categoryId)?.subcategories ?? [], [options.categories, v.categoryId])
  const orientation = Number(v.widthCm) > 0 && Number(v.heightCm) > 0 ? deriveOrientation(Number(v.widthCm), Number(v.heightCm)) : null
  const toggleTerm = (id: string) => setTerms((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })
  const submit = () =>
    start(async () => {
      setErrors({})
      const payload = {
        id: a?.id,
        ...v,
        subcategoryId: v.subcategoryId || null,
        editionSize: v.editionSize ? Number(v.editionSize) : null,
        depthCm: v.depthCm ? Number(v.depthCm) : null,
        weightKg: v.weightKg ? Number(v.weightKg) : null,
        yearCreated: v.yearCreated ? Number(v.yearCreated) : null,
        termIds: [...terms],
        images: images.map((i) => ({ id: i.id, path: i.path, url: i.url, width: i.width, height: i.height, alt: i.alt })),
      }
      const res = await action(payload)
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {})
        toast.error(res.error)
        return
      }
      toast.success(res.message ?? "Saved")
      router.push(afterSavePath(res.data.id))
      router.refresh()
    })

  const err = (k: string) => errors[k]

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }} className="pb-28">

      <Section title="Images" description="The first image is the cover. Add an in-room view and close-up details if you can.">
        <ImageUploader value={images} onChange={setImages} bucket="artworks" max={10} />
      </Section>

      <Section title="The work">
        <Field id="aw-title" label="Title" required error={err("title")}><Input {...text("title")} maxLength={160} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="aw-categoryId" label="Category" required error={err("categoryId")}>
            <select {...text("categoryId")} onChange={(e) => setV((s) => ({ ...s, categoryId: e.target.value, subcategoryId: "" }))} className="h-11 w-full border border-input bg-white px-3 text-sm">
              <option value="">Select category</option>
              {options.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field id="aw-subcategoryId" label="Type">
            <select {...text("subcategoryId")} disabled={subcats.length === 0} className="h-11 w-full border border-input bg-white px-3 text-sm disabled:opacity-50">
              <option value="">—</option>
              {subcats.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
        </div>
        <Field id="aw-description" label="Description" hint="What inspired it, the technique, how it feels in a room." error={err("description")}><Textarea {...text("description")} rows={6} maxLength={5000} /></Field>
        <div><p className="mb-2 text-[13px] font-medium">Medium</p><TermPicker terms={options.terms.medium} selected={terms} onToggle={toggleTerm} /></div>
        <div><p className="mb-2 text-[13px] font-medium">Style</p><TermPicker terms={options.terms.style} selected={terms} onToggle={toggleTerm} /></div>
        <div><p className="mb-2 text-[13px] font-medium">Subject</p><TermPicker terms={options.terms.subject} selected={terms} onToggle={toggleTerm} /></div>
        <div><p className="mb-2 text-[13px] font-medium">Dominant colours</p><TermPicker terms={options.terms.color} selected={terms} onToggle={toggleTerm} /></div>
      </Section>

      <Section title="Size & materials">
        <div className="grid gap-5 sm:grid-cols-4">
          <Field id="aw-widthCm" label="Width (cm)" required error={err("widthCm")}><Input {...text("widthCm")} inputMode="decimal" /></Field>
          <Field id="aw-heightCm" label="Height (cm)" required error={err("heightCm")}><Input {...text("heightCm")} inputMode="decimal" /></Field>
          <Field id="aw-depthCm" label="Depth (cm)"><Input {...text("depthCm")} inputMode="decimal" /></Field>
          <Field id="aw-weightKg" label="Weight (kg)"><Input {...text("weightKg")} inputMode="decimal" /></Field>
        </div>
        {orientation && <p className="text-xs text-stone">Orientation: <span className="capitalize text-ink">{orientation}</span> (set automatically)</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="aw-material" label="Surface / material" hint="e.g. Canvas, Handmade paper, Cast bronze"><Input {...text("material")} /></Field>
          <Field id="aw-yearCreated" label="Year created" error={err("yearCreated")}><Input {...text("yearCreated")} inputMode="numeric" /></Field>
        </div>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm"><Switch checked={v.isFramed} onCheckedChange={set("isFramed")} /> Framed</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={v.readyToHang} onCheckedChange={set("readyToHang")} /> Ready to hang</label>
        </div>
        <Field id="aw-framingDetails" label="Framing details"><Input {...text("framingDetails")} /></Field>
      </Section>

      <Section title="Edition, price & stock" description="Prices are in rupees and include GST.">
        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Edition type">
          {(["original", "limited_edition", "open_edition"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={v.editionType === t} onClick={() => setV((s) => ({ ...s, editionType: t, stockQuantity: t === "original" ? "1" : s.stockQuantity, maxPerOrder: t === "original" ? "1" : s.maxPerOrder }))} className={cn("border p-3 text-left text-sm", v.editionType === t ? "border-ink ring-1 ring-ink" : "border-hairline bg-white")}>
              {t === "original" ? "Original (one of a kind)" : t === "limited_edition" ? "Limited edition" : "Open edition print"}
            </button>
          ))}
        </div>
        {v.editionType === "limited_edition" && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="aw-editionSize" label="Edition size" required error={err("editionSize")}><Input {...text("editionSize")} inputMode="numeric" /></Field>
            <Field id="aw-editionNumber" label="Edition number" hint="Optional, e.g. 4/25"><Input {...text("editionNumber")} /></Field>
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="aw-priceRupees" label="Price (₹)" required error={err("priceRupees")}><Input {...text("priceRupees")} inputMode="numeric" /></Field>
          <Field id="aw-salePriceRupees" label="Sale price (₹)" hint="Optional — shows as a discount" error={err("salePriceRupees")}><Input {...text("salePriceRupees")} inputMode="numeric" /></Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field id="aw-stockQuantity" label="Stock" required error={err("stockQuantity")}><Input {...text("stockQuantity")} inputMode="numeric" /></Field>
          <Field id="aw-maxPerOrder" label="Max per order" error={err("maxPerOrder")}><Input {...text("maxPerOrder")} inputMode="numeric" disabled={v.editionType === "original"} /></Field>
          <Field id="aw-lowStockThreshold" label="Low-stock alert at"><Input {...text("lowStockThreshold")} inputMode="numeric" /></Field>
        </div>
      </Section>

      <Section title="Authenticity & shipping">
        <label className="flex items-center gap-2 text-sm"><Switch checked={v.hasCertificate} onCheckedChange={set("hasCertificate")} /> Ships with a certificate of authenticity</label>
        <Field id="aw-authenticityDetails" label="Authenticity details"><Textarea {...text("authenticityDetails")} rows={3} /></Field>
        <div className="grid gap-5 sm:grid-cols-[1fr_160px]">
          <Field id="aw-shippingDetails" label="Packing & shipping notes"><Input {...text("shippingDetails")} /></Field>
          <Field id="aw-shipsInDays" label="Ships in (days)" error={err("shipsInDays")}><Input {...text("shipsInDays")} inputMode="numeric" /></Field>
        </div>
      </Section>

      <Section title="Publishing & merchandising" description="Drafts and unpublished works are hidden from the store.">
          <Field id="aw-status" label="Status">
            <select {...text("status")} className="h-11 w-full border border-input bg-white px-3 text-sm">
              {Object.entries(ARTWORK_STATUS_LABELS)
                .filter(([k]) => ["draft", "published", "unpublished", "archived"].includes(k) || k === a?.status)
                .map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm"><Switch checked={v.isFeatured} onCheckedChange={set("isFeatured")} /> Featured</label>
            <label className="flex items-center gap-2 text-sm"><Switch checked={v.isBestseller} onCheckedChange={set("isBestseller")} /> Bestseller</label>
            <label className="flex items-center gap-2 text-sm"><Switch checked={v.isTrending} onCheckedChange={set("isTrending")} /> Trending</label>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="aw-sku" label="SKU"><Input {...text("sku")} /></Field>
            <Field id="aw-seoTitle" label="SEO title"><Input {...text("seoTitle")} maxLength={160} /></Field>
          </div>
          <Field id="aw-seoDescription" label="SEO description"><Textarea {...text("seoDescription")} rows={2} maxLength={320} /></Field>
        </Section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-end gap-3 px-4 py-3 sm:px-6">
          {Object.keys(errors).length > 0 && <p className="mr-auto text-xs text-destructive">Please fix the highlighted fields.</p>}
          <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save</Button>
        </div>
      </div>
    </form>
  )
}
