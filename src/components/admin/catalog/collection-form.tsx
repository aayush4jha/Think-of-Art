"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { Loader2, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Field } from "@/components/forms/field"
import { ImageUploader, type UploadedImage } from "@/components/forms/image-uploader"
import { slugify } from "@/lib/format"
import { deleteCollection, saveCollection, type PickerArtwork } from "@/server/actions/admin/catalog-collections"
import { ArtworkPicker } from "./artwork-picker"
import { ConfirmAction } from "./common"

export type CollectionValue = {
  id?: string
  title: string
  slug: string
  subtitle: string | null
  description: string | null
  cover_image_url: string | null
  is_featured: boolean
  is_active: boolean
  seo_title: string | null
  seo_description: string | null
  rules: { min_price_paise?: number; max_price_paise?: number; category_slug?: string; edition_type?: string; term_slug?: string }
}

export function CollectionForm({ initial, picked = [], categories, terms }: { initial?: CollectionValue; picked?: PickerArtwork[]; categories: { slug: string; name: string }[]; terms: { slug: string; name: string; kind: string }[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [v, setV] = useState({
    title: initial?.title ?? "",
    slug: initial?.slug ?? "",
    subtitle: initial?.subtitle ?? "",
    description: initial?.description ?? "",
    is_featured: initial?.is_featured ?? false,
    is_active: initial?.is_active ?? true,
    seo_title: initial?.seo_title ?? "",
    seo_description: initial?.seo_description ?? "",
  })
  const [rules, setRules] = useState({
    min_price_rupees: initial?.rules.min_price_paise ? String(initial.rules.min_price_paise / 100) : "",
    max_price_rupees: initial?.rules.max_price_paise ? String(initial.rules.max_price_paise / 100) : "",
    category_slug: initial?.rules.category_slug ?? "",
    edition_type: initial?.rules.edition_type ?? "",
    term_slug: initial?.rules.term_slug ?? "",
  })
  const [cover, setCover] = useState<UploadedImage[]>(initial?.cover_image_url ? [{ path: null, url: initial.cover_image_url, width: null, height: null, alt: "" }] : [])
  const [items, setItems] = useState<PickerArtwork[]>(picked)

  const submit = () =>
    start(async () => {
      setErrors({})
      const res = await saveCollection({
        id: initial?.id,
        ...v,
        cover_image_url: cover[0]?.url ?? null,
        rules: {
          min_price_rupees: rules.min_price_rupees ? Number(rules.min_price_rupees) : null,
          max_price_rupees: rules.max_price_rupees ? Number(rules.max_price_rupees) : null,
          category_slug: rules.category_slug || null,
          edition_type: rules.edition_type || null,
          term_slug: rules.term_slug || null,
        },
        artworkIds: items.map((i) => i.id),
      })
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {})
        toast.error(res.error)
        return
      }
      toast.success(res.message)
      if (!initial?.id) router.push(`/admin/collections/${res.data.id}`)
      router.refresh()
    })

  const hasRules = Object.values(rules).some(Boolean)
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }} className="space-y-8">
      <section className="grid gap-5 border border-hairline bg-white p-5 sm:grid-cols-2">
        <Field id="co-title" label="Title" required error={errors.title}><Input id="co-title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value, slug: initial ? v.slug : slugify(e.target.value) })} /></Field>
        <Field id="co-slug" label="Slug" required hint={`/collections/${v.slug || "…"}`} error={errors.slug}><Input id="co-slug" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} /></Field>
        <Field id="co-subtitle" label="Subtitle" className="sm:col-span-2"><Input id="co-subtitle" value={v.subtitle} onChange={(e) => setV({ ...v, subtitle: e.target.value })} /></Field>
        <Field id="co-desc" label="Editorial description" className="sm:col-span-2"><Textarea id="co-desc" rows={4} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_featured} onCheckedChange={(c) => setV({ ...v, is_featured: c })} /> Featured on homepage & menu</label>
        <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_active} onCheckedChange={(c) => setV({ ...v, is_active: c })} /> Active</label>
        <Field id="co-seo-title" label="SEO title"><Input id="co-seo-title" value={v.seo_title} onChange={(e) => setV({ ...v, seo_title: e.target.value })} /></Field>
        <Field id="co-seo-desc" label="SEO description"><Input id="co-seo-desc" value={v.seo_description} onChange={(e) => setV({ ...v, seo_description: e.target.value })} /></Field>
      </section>

      <section className="border border-hairline bg-white p-5">
        <p className="mb-2 text-[13px] font-medium">Cover image</p>
        <ImageUploader value={cover} onChange={(x) => setCover(x.slice(-1))} bucket="cms" max={1} label="Cover" />
      </section>

      <section className="border border-hairline bg-white p-5">
        <h2 className="font-display text-xl">Automatic rules</h2>
        <p className="mt-1 text-sm text-stone">Published artworks matching all rules join the collection automatically, in addition to hand-picked works.{!hasRules && " No rules set — only hand-picked works are shown."}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field id="r-min" label="Min price (₹)"><Input id="r-min" inputMode="numeric" value={rules.min_price_rupees} onChange={(e) => setRules({ ...rules, min_price_rupees: e.target.value })} /></Field>
          <Field id="r-max" label="Max price (₹)" error={errors["rules.max_price_rupees"]}><Input id="r-max" inputMode="numeric" value={rules.max_price_rupees} onChange={(e) => setRules({ ...rules, max_price_rupees: e.target.value })} /></Field>
          <Field id="r-edition" label="Edition">
            <select id="r-edition" value={rules.edition_type} onChange={(e) => setRules({ ...rules, edition_type: e.target.value })} className="h-11 w-full border border-input bg-white px-3 text-sm">
              <option value="">Any</option><option value="original">Originals</option><option value="limited_edition">Limited editions</option><option value="open_edition">Prints</option>
            </select>
          </Field>
          <Field id="r-cat" label="Category">
            <select id="r-cat" value={rules.category_slug} onChange={(e) => setRules({ ...rules, category_slug: e.target.value })} className="h-11 w-full border border-input bg-white px-3 text-sm">
              <option value="">Any</option>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </Field>
          <Field id="r-term" label="Style / subject / medium" className="sm:col-span-2">
            <select id="r-term" value={rules.term_slug} onChange={(e) => setRules({ ...rules, term_slug: e.target.value })} className="h-11 w-full border border-input bg-white px-3 text-sm">
              <option value="">Any</option>{terms.map((t) => <option key={`${t.kind}:${t.slug}`} value={t.slug}>{t.kind}: {t.name}</option>)}
            </select>
          </Field>
        </div>
      </section>

      <section className="border border-hairline bg-white p-5">
        <h2 className="mb-4 font-display text-xl">Hand-picked artworks</h2>
        <ArtworkPicker value={items} onChange={setItems} />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {initial?.id ? <ConfirmAction label={<><Trash2 /> Delete collection</>} title="Delete this collection?" description="Artworks are not affected." destructive confirmLabel="Delete" action={() => deleteCollection(initial.id!)} onDone={(r) => r.ok && router.push("/admin/collections")} /> : <span />}
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save collection</Button>
      </div>
    </form>
  )
}
