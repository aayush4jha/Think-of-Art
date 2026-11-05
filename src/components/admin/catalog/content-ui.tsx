"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field } from "@/components/forms/field"
import { ImageUploader, type UploadedImage } from "@/components/forms/image-uploader"
import { Markdown } from "@/components/common/markdown"
import { slugify } from "@/lib/format"
import { cn } from "@/lib/utils"
import {
  deleteContentRow, moveContentRow, saveBanner, saveBlogPost, saveFaq, saveStaticPage, saveTestimonial, setContentActive, updateHomepageSection,
} from "@/server/actions/admin/content"
import { ConfirmAction, useActionRunner } from "./common"

type Res = { ok: boolean; error?: string; message?: string; fieldErrors?: Record<string, string[]>; data?: unknown }

function useSave() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const submit = (fn: () => Promise<Res>, onOk?: (r: Res) => void) =>
    start(async () => {
      setErrors({})
      const res = await fn()
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {})
        toast.error(res.error)
        return
      }
      toast.success(res.message ?? "Saved")
      onOk?.(res)
      router.refresh()
    })
  return { pending, errors, submit }
}

const img = (url: string | null): UploadedImage[] => (url ? [{ path: null, url, width: null, height: null, alt: "" }] : [])

export function OrderControls({ table, id, first, last, active, name, deletable }: { table: "homepage_sections" | "homepage_banners" | "testimonials" | "faqs"; id: string; first: boolean; last: boolean; active: boolean; name: string; deletable?: boolean }) {
  const { pending, run } = useActionRunner()
  return (
    <div className="flex items-center justify-end gap-1">
      <Button variant="ghost" size="icon-sm" aria-label={`Move ${name} up`} disabled={pending || first} onClick={() => run(() => moveContentRow(table, id, "up"))}><ArrowUp /></Button>
      <Button variant="ghost" size="icon-sm" aria-label={`Move ${name} down`} disabled={pending || last} onClick={() => run(() => moveContentRow(table, id, "down"))}><ArrowDown /></Button>
      <Switch aria-label={`${name} visible`} checked={active} disabled={pending} onCheckedChange={(c) => run(() => setContentActive(table, id, c))} />
      {deletable && table !== "homepage_sections" && (
        <ConfirmAction label={<Trash2 />} variant="ghost" size="icon-sm" title={`Delete “${name}”?`} description="This cannot be undone." destructive confirmLabel="Delete" action={() => deleteContentRow(table, id)} />
      )}
    </div>
  )
}

const SECTION_HELP: Record<string, string> = {
  artwork_rail: '{"source": "trending" | "new" | "bestselling" | "featured" | "popular", "limit": 8, "category_slug": "paintings"}',
  collections: '{"featured_only": true, "limit": 4}',
  term_tiles: '{"kind": "style" | "subject", "limit": 8}',
  price_bands: '{"bands": [[0, 1000000], [1000000, null]]}  — amounts in paise',
  category_tiles: '{"limit": 8}',
  testimonials: '{"limit": 6}',
  blog_posts: '{"limit": 3}',
  recommended: '{"limit": 8}',
}

export function SectionDialog({ section }: { section: { id: string; key: string; type: string; title: string | null; subtitle: string | null; config: unknown; is_active: boolean } }) {
  const [open, setOpen] = useState(false)
  const { pending, errors, submit } = useSave()
  const [v, setV] = useState({ title: section.title ?? "", subtitle: section.subtitle ?? "", configJson: JSON.stringify(section.config ?? {}, null, 2), is_active: section.is_active })
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Edit ${section.key}`}><Pencil /></Button></DialogTrigger>
      <DialogContent className="rounded-[2px] sm:max-w-lg">
        <DialogHeader><DialogTitle>Edit section · {section.key}</DialogTitle><DialogDescription>Block type: {section.type.replace(/_/g, " ")}</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(() => updateHomepageSection({ id: section.id, ...v }), () => setOpen(false)) }}>
          <Field id="sec-title" label="Heading"><Input id="sec-title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
          <Field id="sec-sub" label="Subheading"><Input id="sec-sub" value={v.subtitle} onChange={(e) => setV({ ...v, subtitle: e.target.value })} /></Field>
          <Field id="sec-config" label="Options (JSON)" hint={SECTION_HELP[section.type] ?? "No options for this block."} error={errors.configJson}>
            <Textarea id="sec-config" rows={6} className="font-mono text-xs" value={v.configJson} onChange={(e) => setV({ ...v, configJson: e.target.value })} />
          </Field>
          <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_active} onCheckedChange={(c) => setV({ ...v, is_active: c })} /> Visible on the homepage</label>
          <Button type="submit" disabled={pending} className="w-full">{pending && <Loader2 className="animate-spin" />} Save section</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** datetime-local value (visitor's local time) <-> ISO */
const toLocalInput = (isoValue: string | null) => {
  if (!isoValue) return ""
  const d = new Date(isoValue)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null)

export type BannerValue = { id?: string; placement: "hero" | "announcement" | "promo"; eyebrow: string | null; title: string; subtitle: string | null; image_url: string | null; mobile_image_url: string | null; cta_label: string | null; cta_href: string | null; theme: "light" | "dark"; is_active: boolean; starts_at: string | null; ends_at: string | null }

export function BannerForm({ initial }: { initial?: BannerValue }) {
  const router = useRouter()
  const { pending, errors, submit } = useSave()
  const [v, setV] = useState({
    placement: initial?.placement ?? "hero",
    eyebrow: initial?.eyebrow ?? "",
    title: initial?.title ?? "",
    subtitle: initial?.subtitle ?? "",
    cta_label: initial?.cta_label ?? "",
    cta_href: initial?.cta_href ?? "",
    theme: initial?.theme ?? "light",
    is_active: initial?.is_active ?? true,
    starts_at: toLocalInput(initial?.starts_at ?? null),
    ends_at: toLocalInput(initial?.ends_at ?? null),
  })
  const [desktop, setDesktop] = useState(img(initial?.image_url ?? null))
  const [mobile, setMobile] = useState(img(initial?.mobile_image_url ?? null))
  const f = (k: keyof typeof v) => ({ id: `bn-${k}`, value: String(v[k]), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value }) })
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        submit(
          () => saveBanner({ id: initial?.id, ...v, image_url: desktop[0]?.url ?? null, mobile_image_url: mobile[0]?.url ?? null, starts_at: fromLocalInput(v.starts_at), ends_at: fromLocalInput(v.ends_at) }),
          () => router.push("/admin/content/homepage")
        )
      }}
    >
      <section className="grid gap-5 border border-hairline bg-white p-5 sm:grid-cols-2">
        <Field id="bn-placement" label="Placement">
          <select {...f("placement")} className="h-11 w-full border border-input bg-white px-3 text-sm">
            <option value="hero">Hero slideshow</option><option value="announcement">Announcement bar</option><option value="promo">Promo block</option>
          </select>
        </Field>
        <Field id="bn-theme" label="Text colour">
          <select {...f("theme")} className="h-11 w-full border border-input bg-white px-3 text-sm"><option value="light">Dark text on light image</option><option value="dark">Light text on dark image</option></select>
        </Field>
        <Field id="bn-title" label={v.placement === "announcement" ? "Message" : "Headline"} required className="sm:col-span-2" error={errors.title}><Input {...f("title")} /></Field>
        {v.placement !== "announcement" && (
          <>
            <Field id="bn-eyebrow" label="Eyebrow"><Input {...f("eyebrow")} /></Field>
            <Field id="bn-subtitle" label="Supporting text"><Input {...f("subtitle")} /></Field>
            <Field id="bn-cta_label" label="Button label"><Input {...f("cta_label")} /></Field>
          </>
        )}
        <Field id="bn-cta_href" label="Link" hint="e.g. /art/paintings or https://…" error={errors.cta_href}><Input {...f("cta_href")} /></Field>
        <Field id="bn-starts_at" label="Show from" hint="Optional"><Input type="datetime-local" {...f("starts_at")} /></Field>
        <Field id="bn-ends_at" label="Show until" hint="Optional" error={errors.ends_at}><Input type="datetime-local" {...f("ends_at")} /></Field>
        <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_active} onCheckedChange={(c) => setV({ ...v, is_active: c })} /> Active</label>
      </section>
      {v.placement !== "announcement" && (
        <section className="grid gap-5 border border-hairline bg-white p-5 sm:grid-cols-2">
          <div><p className="mb-2 text-[13px] font-medium">Desktop image (wide, ~2400×1200)</p><ImageUploader value={desktop} onChange={(x) => setDesktop(x.slice(-1))} bucket="cms" max={1} label="Image" />{errors.image_url && <p className="mt-1 text-xs text-destructive">{errors.image_url[0]}</p>}</div>
          <div><p className="mb-2 text-[13px] font-medium">Mobile image (portrait, optional)</p><ImageUploader value={mobile} onChange={(x) => setMobile(x.slice(-1))} bucket="cms" max={1} label="Image" /></div>
        </section>
      )}
      <div className="flex items-center justify-between">
        {initial?.id ? <ConfirmAction label={<><Trash2 /> Delete</>} title="Delete this banner?" destructive confirmLabel="Delete" action={() => deleteContentRow("homepage_banners", initial.id!)} onDone={(r) => r.ok && router.push("/admin/content/homepage")} /> : <span />}
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save banner</Button>
      </div>
    </form>
  )
}

export function MarkdownEditor({ id, value, onChange, error, rows = 18 }: { id: string; value: string; onChange: (v: string) => void; error?: string[]; rows?: number }) {
  const [tab, setTab] = useState<"write" | "preview">("write")
  return (
    <div>
      <div className="mb-2 flex gap-1 lg:hidden" role="tablist">
        {(["write", "preview"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("px-3 py-1.5 text-xs capitalize", tab === t ? "bg-ink text-paper" : "border border-hairline")}>{t}</button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={cn(tab === "preview" && "max-lg:hidden")}>
          <Textarea id={id} rows={rows} className="font-mono text-[13px] leading-6" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} />
          <p className="mt-1 text-xs text-stone">Markdown: ## headings, **bold**, *italic*, [links](/art), - lists, &gt; quotes. HTML is not allowed.</p>
          {error && <p className="mt-1 text-xs text-destructive">{error[0]}</p>}
        </div>
        <div className={cn("min-h-40 overflow-auto border border-hairline bg-paper p-5", tab === "write" && "max-lg:hidden")} aria-label="Preview">
          {value.trim() ? <Markdown>{value}</Markdown> : <p className="text-sm text-stone">Preview appears here.</p>}
        </div>
      </div>
    </div>
  )
}

export type BlogValue = { id?: string; title: string; slug: string; excerpt: string | null; cover_image_url: string | null; body_markdown: string; author_name: string | null; tags: string[]; status: "draft" | "published"; published_at: string | null; seo_title: string | null; seo_description: string | null }

export function BlogForm({ initial }: { initial?: BlogValue }) {
  const router = useRouter()
  const { pending, errors, submit } = useSave()
  const [v, setV] = useState({
    title: initial?.title ?? "",
    slug: initial?.slug ?? "",
    excerpt: initial?.excerpt ?? "",
    body_markdown: initial?.body_markdown ?? "",
    author_name: initial?.author_name ?? "",
    tags: (initial?.tags ?? []).join(", "),
    published_at: toLocalInput(initial?.published_at ?? null),
    seo_title: initial?.seo_title ?? "",
    seo_description: initial?.seo_description ?? "",
  })
  const [cover, setCover] = useState(img(initial?.cover_image_url ?? null))
  const save = (status: "draft" | "published") =>
    submit(
      () => saveBlogPost({ id: initial?.id, ...v, status, cover_image_url: cover[0]?.url ?? null, tags: v.tags.split(",").map((t) => t.trim()).filter(Boolean), published_at: fromLocalInput(v.published_at) }),
      (r) => !initial?.id && router.push(`/admin/content/blog/${(r.data as { id: string }).id}`)
    )
  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save(initial?.status ?? "draft") }}>
      <section className="grid gap-5 border border-hairline bg-white p-5 sm:grid-cols-2">
        <Field id="bp-title" label="Title" required className="sm:col-span-2" error={errors.title}><Input id="bp-title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value, slug: initial ? v.slug : slugify(e.target.value) })} /></Field>
        <Field id="bp-slug" label="Slug" required hint={`/blog/${v.slug || "…"}`} error={errors.slug}><Input id="bp-slug" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} /></Field>
        <Field id="bp-author" label="Author"><Input id="bp-author" value={v.author_name} onChange={(e) => setV({ ...v, author_name: e.target.value })} /></Field>
        <Field id="bp-excerpt" label="Excerpt" className="sm:col-span-2"><Textarea id="bp-excerpt" rows={2} value={v.excerpt} onChange={(e) => setV({ ...v, excerpt: e.target.value })} /></Field>
        <Field id="bp-tags" label="Tags" hint="Comma separated"><Input id="bp-tags" value={v.tags} onChange={(e) => setV({ ...v, tags: e.target.value })} /></Field>
        <Field id="bp-published" label="Publish date" hint="Defaults to now when publishing"><Input id="bp-published" type="datetime-local" value={v.published_at} onChange={(e) => setV({ ...v, published_at: e.target.value })} /></Field>
      </section>
      <section className="border border-hairline bg-white p-5"><p className="mb-2 text-[13px] font-medium">Cover image</p><ImageUploader value={cover} onChange={(x) => setCover(x.slice(-1))} bucket="cms" max={1} label="Cover" /></section>
      <section className="border border-hairline bg-white p-5"><p className="mb-2 text-[13px] font-medium">Article</p><MarkdownEditor id="bp-body" value={v.body_markdown} onChange={(b) => setV({ ...v, body_markdown: b })} error={errors.body_markdown} /></section>
      <section className="grid gap-5 border border-hairline bg-white p-5 sm:grid-cols-2">
        <Field id="bp-seo-title" label="SEO title"><Input id="bp-seo-title" value={v.seo_title} onChange={(e) => setV({ ...v, seo_title: e.target.value })} /></Field>
        <Field id="bp-seo-desc" label="SEO description"><Input id="bp-seo-desc" value={v.seo_description} onChange={(e) => setV({ ...v, seo_description: e.target.value })} /></Field>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {initial?.id ? <ConfirmAction label={<><Trash2 /> Delete</>} title="Delete this post?" destructive confirmLabel="Delete" action={() => deleteContentRow("blog_posts", initial.id!)} onDone={(r) => r.ok && router.push("/admin/content/blog")} /> : <span />}
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={pending} onClick={() => save("draft")}>{initial?.status === "published" ? "Unpublish" : "Save draft"}</Button>
          <Button type="button" disabled={pending} onClick={() => save("published")}>{pending && <Loader2 className="animate-spin" />} {initial?.status === "published" ? "Update" : "Publish"}</Button>
        </div>
      </div>
    </form>
  )
}

export type PageValue = { id?: string; slug: string; title: string; summary: string | null; body_markdown: string; seo_title: string | null; seo_description: string | null; is_published: boolean }

export function PageForm({ initial, system }: { initial?: PageValue; system?: boolean }) {
  const router = useRouter()
  const { pending, errors, submit } = useSave()
  const [v, setV] = useState<PageValue>(initial ?? { slug: "", title: "", summary: "", body_markdown: "", seo_title: "", seo_description: "", is_published: true })
  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); submit(() => saveStaticPage({ ...v, id: initial?.id }), (r) => !initial?.id && router.push(`/admin/content/pages/${(r.data as { id: string }).id}`)) }}>
      <section className="grid gap-5 border border-hairline bg-white p-5 sm:grid-cols-2">
        <Field id="pg-title" label="Title" required error={errors.title}><Input id="pg-title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value, slug: initial ? v.slug : slugify(e.target.value) })} /></Field>
        <Field id="pg-slug" label="Slug" required hint={system ? "Built-in page — URL is fixed" : `/${v.slug || "…"}`} error={errors.slug}><Input id="pg-slug" value={v.slug} disabled={system} onChange={(e) => setV({ ...v, slug: e.target.value })} /></Field>
        <Field id="pg-summary" label="Summary" className="sm:col-span-2"><Input id="pg-summary" value={v.summary ?? ""} onChange={(e) => setV({ ...v, summary: e.target.value })} /></Field>
        <Field id="pg-seo-title" label="SEO title"><Input id="pg-seo-title" value={v.seo_title ?? ""} onChange={(e) => setV({ ...v, seo_title: e.target.value })} /></Field>
        <Field id="pg-seo-desc" label="SEO description"><Input id="pg-seo-desc" value={v.seo_description ?? ""} onChange={(e) => setV({ ...v, seo_description: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_published} onCheckedChange={(c) => setV({ ...v, is_published: c })} /> Published</label>
      </section>
      <section className="border border-hairline bg-white p-5"><MarkdownEditor id="pg-body" value={v.body_markdown} onChange={(b) => setV({ ...v, body_markdown: b })} error={errors.body_markdown} /></section>
      <div className="flex items-center justify-between">
        {initial?.id && !system ? <ConfirmAction label={<><Trash2 /> Delete</>} title="Delete this page?" destructive confirmLabel="Delete" action={() => deleteContentRow("static_pages", initial.id!)} onDone={(r) => r.ok && router.push("/admin/content/pages")} /> : <span />}
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save page</Button>
      </div>
    </form>
  )
}

export function TestimonialDialog({ initial }: { initial?: { id: string; author_name: string; author_location: string | null; quote: string; rating: number | null; avatar_url: string | null; is_active: boolean } }) {
  const [open, setOpen] = useState(false)
  const { pending, errors, submit } = useSave()
  const [v, setV] = useState({ author_name: initial?.author_name ?? "", author_location: initial?.author_location ?? "", quote: initial?.quote ?? "", rating: initial?.rating ? String(initial.rating) : "5", is_active: initial?.is_active ?? true })
  const [avatar, setAvatar] = useState(img(initial?.avatar_url ?? null))
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{initial ? <Button variant="ghost" size="icon-sm" aria-label={`Edit testimonial from ${initial.author_name}`}><Pencil /></Button> : <Button size="sm"><Plus /> Add testimonial</Button>}</DialogTrigger>
      <DialogContent className="rounded-[2px] sm:max-w-lg">
        <DialogHeader><DialogTitle>{initial ? "Edit testimonial" : "New testimonial"}</DialogTitle><DialogDescription>Only publish genuine feedback you have permission to share.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(() => saveTestimonial({ id: initial?.id, ...v, rating: v.rating ? Number(v.rating) : null, avatar_url: avatar[0]?.url ?? null }), () => setOpen(false)) }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="tm-name" label="Name" required error={errors.author_name}><Input id="tm-name" value={v.author_name} onChange={(e) => setV({ ...v, author_name: e.target.value })} /></Field>
            <Field id="tm-loc" label="Location"><Input id="tm-loc" value={v.author_location} onChange={(e) => setV({ ...v, author_location: e.target.value })} /></Field>
          </div>
          <Field id="tm-quote" label="Quote" required error={errors.quote}><Textarea id="tm-quote" rows={4} value={v.quote} onChange={(e) => setV({ ...v, quote: e.target.value })} /></Field>
          <Field id="tm-rating" label="Rating">
            <select id="tm-rating" value={v.rating} onChange={(e) => setV({ ...v, rating: e.target.value })} className="h-11 w-full border border-input bg-white px-3 text-sm"><option value="">None</option>{[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} stars</option>)}</select>
          </Field>
          <ImageUploader value={avatar} onChange={(x) => setAvatar(x.slice(-1))} bucket="cms" max={1} label="Photo" />
          <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_active} onCheckedChange={(c) => setV({ ...v, is_active: c })} /> Visible</label>
          <Button type="submit" disabled={pending} className="w-full">{pending && <Loader2 className="animate-spin" />} Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function FaqDialog({ initial, categories }: { initial?: { id: string; category: string; question: string; answer_markdown: string; is_active: boolean }; categories: string[] }) {
  const [open, setOpen] = useState(false)
  const { pending, errors, submit } = useSave()
  const [v, setV] = useState({ category: initial?.category ?? categories[0] ?? "General", question: initial?.question ?? "", answer_markdown: initial?.answer_markdown ?? "", is_active: initial?.is_active ?? true })
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{initial ? <Button variant="ghost" size="icon-sm" aria-label="Edit FAQ"><Pencil /></Button> : <Button size="sm"><Plus /> Add FAQ</Button>}</DialogTrigger>
      <DialogContent className="rounded-[2px] sm:max-w-xl">
        <DialogHeader><DialogTitle>{initial ? "Edit FAQ" : "New FAQ"}</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(() => saveFaq({ id: initial?.id, ...v }), () => setOpen(false)) }}>
          <Field id="fq-cat" label="Category" required hint="Questions are grouped by category" error={errors.category}>
            <Input id="fq-cat" list="faq-cats" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} />
            <datalist id="faq-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field id="fq-q" label="Question" required error={errors.question}><Input id="fq-q" value={v.question} onChange={(e) => setV({ ...v, question: e.target.value })} /></Field>
          <Field id="fq-a" label="Answer (Markdown)" required error={errors.answer_markdown}><Textarea id="fq-a" rows={5} value={v.answer_markdown} onChange={(e) => setV({ ...v, answer_markdown: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_active} onCheckedChange={(c) => setV({ ...v, is_active: c })} /> Visible</label>
          <Button type="submit" disabled={pending} className="w-full">{pending && <Loader2 className="animate-spin" />} Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
