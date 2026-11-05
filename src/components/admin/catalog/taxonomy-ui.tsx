"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field } from "@/components/forms/field"
import { ImageUploader, type UploadedImage } from "@/components/forms/image-uploader"
import { slugify } from "@/lib/format"
import { deleteTaxonomyItem, moveTaxonomyItem, saveCategory, saveSubcategory, saveTerm, setTaxonomyActive } from "@/server/actions/admin/catalog-taxonomy"
import { ConfirmAction, useActionRunner } from "./common"

type Table = "categories" | "subcategories" | "taxonomy_terms"

export function RowControls({ table, id, active, name, first, last }: { table: Table; id: string; active: boolean; name: string; first: boolean; last: boolean }) {
  const { pending, run } = useActionRunner()
  return (
    <div className="flex items-center justify-end gap-1">
      <Button variant="ghost" size="icon-sm" aria-label={`Move ${name} up`} disabled={pending || first} onClick={() => run(() => moveTaxonomyItem(table, id, "up"))}><ArrowUp /></Button>
      <Button variant="ghost" size="icon-sm" aria-label={`Move ${name} down`} disabled={pending || last} onClick={() => run(() => moveTaxonomyItem(table, id, "down"))}><ArrowDown /></Button>
      <Switch aria-label={`${name} active`} checked={active} disabled={pending} onCheckedChange={(c) => run(() => setTaxonomyActive(table, id, c))} />
      <ConfirmAction label={<Trash2 />} variant="ghost" size="icon-sm" title={`Delete “${name}”?`} description="This cannot be undone. Items in use cannot be deleted — deactivate them instead." confirmLabel="Delete" destructive action={() => deleteTaxonomyItem(table, id)} />
    </div>
  )
}

function useSave() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const submit = (fn: () => Promise<{ ok: boolean; error?: string; message?: string; fieldErrors?: Record<string, string[]> }>, onOk?: () => void) =>
    start(async () => {
      setErrors({})
      const res = await fn()
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {})
        toast.error(res.error)
        return
      }
      toast.success(res.message ?? "Saved")
      onOk?.()
      router.refresh()
    })
  return { pending, errors, submit }
}

export type CategoryValue = { id?: string; name: string; slug: string; description: string | null; image_url: string | null; seo_title: string | null; seo_description: string | null; gst_rate_percent: number | null; show_in_nav: boolean; is_active: boolean; term_id: string | null }

export function CategoryForm({ initial, terms, onSaved }: { initial?: CategoryValue; terms: { id: string; kind: string; name: string }[]; onSaved?: (id: string) => void }) {
  const { pending, errors, submit } = useSave()
  const [v, setV] = useState<CategoryValue>(initial ?? { name: "", slug: "", description: "", image_url: null, seo_title: "", seo_description: "", gst_rate_percent: null, show_in_nav: true, is_active: true, term_id: null })
  const [img, setImg] = useState<UploadedImage[]>(v.image_url ? [{ path: null, url: v.image_url, width: null, height: null, alt: "" }] : [])
  const [slugTouched, setSlugTouched] = useState(Boolean(initial))
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        submit(() => saveCategory({ ...v, image_url: img[0]?.url ?? null, gst_rate_percent: v.gst_rate_percent ?? null }).then((r) => {
          if (r.ok) onSaved?.(r.data.id)
          return r
        }))
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="c-name" label="Name" required error={errors.name}><Input id="c-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value, slug: slugTouched ? v.slug : slugify(e.target.value) })} /></Field>
        <Field id="c-slug" label="Slug" required hint={`/art/${v.slug || "…"}`} error={errors.slug}><Input id="c-slug" value={v.slug} onChange={(e) => { setSlugTouched(true); setV({ ...v, slug: e.target.value }) }} /></Field>
        <Field id="c-desc" label="Description" className="sm:col-span-2" error={errors.description}><Textarea id="c-desc" rows={3} value={v.description ?? ""} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
        <Field id="c-term" label="Term-backed listing" hint="Shows every artwork with this style/subject instead of assigned artworks">
          <select id="c-term" value={v.term_id ?? ""} onChange={(e) => setV({ ...v, term_id: e.target.value || null })} className="h-11 w-full border border-input bg-white px-3 text-sm">
            <option value="">— Primary category (artworks assigned directly) —</option>
            {terms.map((t) => <option key={t.id} value={t.id}>{t.kind}: {t.name}</option>)}
          </select>
        </Field>
        <Field id="c-gst" label="GST override (%)" hint="Blank uses the default rate" error={errors.gst_rate_percent}><Input id="c-gst" inputMode="decimal" value={v.gst_rate_percent ?? ""} onChange={(e) => setV({ ...v, gst_rate_percent: e.target.value === "" ? null : Number(e.target.value) })} /></Field>
        <Field id="c-seo-title" label="SEO title"><Input id="c-seo-title" value={v.seo_title ?? ""} onChange={(e) => setV({ ...v, seo_title: e.target.value })} /></Field>
        <Field id="c-seo-desc" label="SEO description"><Input id="c-seo-desc" value={v.seo_description ?? ""} onChange={(e) => setV({ ...v, seo_description: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm"><Switch checked={v.show_in_nav} onCheckedChange={(c) => setV({ ...v, show_in_nav: c })} /> Show in navigation</label>
        <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_active} onCheckedChange={(c) => setV({ ...v, is_active: c })} /> Active</label>
      </div>
      <div><p className="mb-2 text-[13px] font-medium">Tile image</p><ImageUploader value={img} onChange={(x) => setImg(x.slice(-1))} bucket="cms" max={1} label="Image" /></div>
      <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save category</Button>
    </form>
  )
}

export function SubcategoryDialog({ categoryId, initial }: { categoryId: string; initial?: { id: string; name: string; slug: string; description: string | null; is_active: boolean } }) {
  const [open, setOpen] = useState(false)
  const { pending, errors, submit } = useSave()
  const [v, setV] = useState({ name: initial?.name ?? "", slug: initial?.slug ?? "", description: initial?.description ?? "", is_active: initial?.is_active ?? true })
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{initial ? <Button variant="ghost" size="icon-sm" aria-label={`Edit ${initial.name}`}><Pencil /></Button> : <Button size="sm" variant="outline"><Plus /> Add subcategory</Button>}</DialogTrigger>
      <DialogContent className="rounded-[2px]">
        <DialogHeader><DialogTitle>{initial ? "Edit subcategory" : "New subcategory"}</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(() => saveSubcategory({ id: initial?.id, category_id: categoryId, ...v, image_url: null }), () => setOpen(false)) }}>
          <Field id="s-name" label="Name" required error={errors.name}><Input id="s-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value, slug: initial ? v.slug : slugify(e.target.value) })} /></Field>
          <Field id="s-slug" label="Slug" required error={errors.slug}><Input id="s-slug" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} /></Field>
          <Field id="s-desc" label="Description"><Textarea id="s-desc" rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_active} onCheckedChange={(c) => setV({ ...v, is_active: c })} /> Active</label>
          <Button type="submit" disabled={pending} className="w-full">{pending && <Loader2 className="animate-spin" />} Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function TermDialog({ kind, initial }: { kind: "style" | "medium" | "subject" | "color"; initial?: { id: string; name: string; slug: string; description: string | null; hex_color: string | null; is_active: boolean } }) {
  const [open, setOpen] = useState(false)
  const { pending, errors, submit } = useSave()
  const [v, setV] = useState({ name: initial?.name ?? "", slug: initial?.slug ?? "", description: initial?.description ?? "", hex_color: initial?.hex_color ?? "", is_active: initial?.is_active ?? true })
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{initial ? <Button variant="ghost" size="icon-sm" aria-label={`Edit ${initial.name}`}><Pencil /></Button> : <Button size="sm"><Plus /> Add {kind}</Button>}</DialogTrigger>
      <DialogContent className="rounded-[2px]">
        <DialogHeader><DialogTitle className="capitalize">{initial ? `Edit ${kind}` : `New ${kind}`}</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(() => saveTerm({ id: initial?.id, kind, ...v, image_url: null }), () => setOpen(false)) }}>
          <Field id="t-name" label="Name" required error={errors.name}><Input id="t-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value, slug: initial ? v.slug : slugify(e.target.value) })} /></Field>
          <Field id="t-slug" label="Slug" required hint="Used in filter URLs — changing it breaks old links" error={errors.slug}><Input id="t-slug" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} /></Field>
          {kind === "color" && (
            <Field id="t-hex" label="Hex colour" required error={errors.hex_color}>
              <div className="flex gap-2"><Input id="t-hex" value={v.hex_color} onChange={(e) => setV({ ...v, hex_color: e.target.value })} placeholder="#A23B24" /><input type="color" aria-label="Pick colour" value={/^#[0-9a-f]{6}$/i.test(v.hex_color) ? v.hex_color : "#cccccc"} onChange={(e) => setV({ ...v, hex_color: e.target.value })} className="h-11 w-14 border border-input" /></div>
            </Field>
          )}
          <Field id="t-desc" label="Description"><Textarea id="t-desc" rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_active} onCheckedChange={(c) => setV({ ...v, is_active: c })} /> Active</label>
          <Button type="submit" disabled={pending} className="w-full">{pending && <Loader2 className="animate-spin" />} Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function NewCategoryForm({ terms }: { terms: { id: string; kind: string; name: string }[] }) {
  const router = useRouter()
  return <CategoryForm terms={terms} onSaved={(id) => router.push(`/admin/categories/${id}`)} />
}
