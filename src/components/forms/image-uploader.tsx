"use client"

import Image from "next/image"
import { useRef, useState } from "react"
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Star, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { uploadImage } from "@/server/actions/uploads"
import { cn } from "@/lib/utils"

export type UploadedImage = { id?: string; path: string | null; url: string; width: number | null; height: number | null; alt: string }

/**
 * Multi-image uploader. Files are validated and re-encoded on the server;
 * the first image is the primary one. Order and alt text are editable.
 */
export function ImageUploader({ value, onChange, bucket, max = 10, label = "Images", requireAlt = false }: {
  value: UploadedImage[]
  onChange: (v: UploadedImage[]) => void
  bucket: "artworks" | "cms" | "reviews" | "avatars"
  max?: number
  label?: string
  requireAlt?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(0)
  const [drag, setDrag] = useState(false)

  const add = async (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, Math.max(0, max - value.length))
    if (list.length === 0) return toast.error(`You can add up to ${max} images.`)
    setBusy((b) => b + list.length)
    const added: UploadedImage[] = []
    for (const file of list) {
      const fd = new FormData()
      fd.set("bucket", bucket)
      fd.set("file", file)
      const res = await uploadImage(fd)
      setBusy((b) => b - 1)
      if (!res.ok) {
        toast.error(`${file.name}: ${res.error}`)
        continue
      }
      added.push({ path: res.data.path, url: res.data.url ?? "", width: res.data.width, height: res.data.height, alt: "" })
    }
    if (added.length) onChange([...value, ...added])
  }

  const move = (i: number, d: number) => {
    const next = [...value]
    const [x] = next.splice(i, 1)
    next.splice(i + d, 0, x!)
    onChange(next)
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          void add(e.dataTransfer.files)
        }}
        className={cn("flex flex-col items-center justify-center gap-2 border border-dashed bg-white px-6 py-8 text-center", drag ? "border-ink bg-wall/50" : "border-ink/25")}
      >
        <ImagePlus className="size-6 text-stone" strokeWidth={1.5} />
        <p className="text-sm">Drag & drop {label.toLowerCase()} here, or{" "}
          <button type="button" onClick={() => input.current?.click()} className="font-medium underline underline-offset-4">browse</button>
        </p>
        <p className="text-xs text-stone">JPEG, PNG, WebP or AVIF · up to {max} images · large photos are resized automatically</p>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={max > 1} className="sr-only" onChange={(e) => e.target.files && void add(e.target.files)} aria-label={`Upload ${label}`} />
        {busy > 0 && <p className="flex items-center gap-2 text-xs text-stone"><Loader2 className="size-3.5 animate-spin" /> Uploading {busy}…</p>}
      </div>
      {value.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {value.map((img, i) => (
            <li key={img.path ?? img.url} className="flex gap-3 border border-hairline bg-white p-2.5">
              <span className="relative size-20 shrink-0 bg-wall">
                {img.url && <Image src={img.url} alt="" fill sizes="80px" className="object-contain" />}
                {i === 0 && <span className="absolute top-1 left-1 inline-flex items-center gap-1 bg-ink px-1.5 py-0.5 text-[10px] text-paper"><Star className="size-2.5" /> Primary</span>}
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  value={img.alt}
                  onChange={(e) => onChange(value.map((v, k) => (k === i ? { ...v, alt: e.target.value } : v)))}
                  placeholder={requireAlt ? "Describe this image (required)" : "Alt text (describe the image)"}
                  aria-label={`Alt text for image ${i + 1}`}
                  className="h-8 w-full border border-hairline px-2 text-xs outline-none focus:border-ink"
                />
                <div className="flex gap-1">
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="grid size-7 place-items-center border border-hairline disabled:opacity-30" aria-label="Move earlier"><ArrowUp className="size-3.5" /></button>
                  <button type="button" disabled={i === value.length - 1} onClick={() => move(i, 1)} className="grid size-7 place-items-center border border-hairline disabled:opacity-30" aria-label="Move later"><ArrowDown className="size-3.5" /></button>
                  <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} className="ml-auto grid size-7 place-items-center border border-hairline text-destructive" aria-label="Remove image"><Trash2 className="size-3.5" /></button>
                </div>
                {img.width && <p className="text-[10px] text-stone">{img.width} × {img.height}px</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
