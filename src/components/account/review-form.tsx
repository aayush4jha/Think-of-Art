"use client"

import { useState, useTransition } from "react"
import { Loader2, Star } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field } from "@/components/forms/field"
import { ImageUploader, type UploadedImage } from "@/components/forms/image-uploader"
import { deleteReview, saveReview } from "@/server/actions/account"
import { cn } from "@/lib/utils"

export function ReviewForm({ artworkId, initial, allowDelete }: { artworkId: string; initial?: { id: string; rating: number; title: string | null; body: string; image_urls: string[] } | null; allowDelete: boolean }) {
  const [rating, setRating] = useState(initial?.rating ?? 0)
  const [hover, setHover] = useState(0)
  const [title, setTitle] = useState(initial?.title ?? "")
  const [body, setBody] = useState(initial?.body ?? "")
  const [images, setImages] = useState<UploadedImage[]>((initial?.image_urls ?? []).map((url) => ({ path: null, url, width: null, height: null, alt: "" })))
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [pending, start] = useTransition()

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const res = await saveReview({ artworkId, rating, title: title || undefined, body, imageUrls: images.map((i) => i.url) })
          if (!res.ok) {
            setErrors(res.fieldErrors ?? {})
            toast.error(res.error)
          } else toast.success(res.message)
        })
      }}
    >
      <div>
        <p className="mb-2 text-[13px] font-medium">Your rating</p>
        <div className="flex gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i} star${i > 1 ? "s" : ""}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(0)} onClick={() => setRating(i)}>
              <Star className={cn("size-7", (hover || rating) >= i ? "fill-ink text-ink" : "text-hairline")} strokeWidth={1.4} />
            </button>
          ))}
        </div>
        {errors.rating && <p className="mt-1 text-xs text-destructive">{errors.rating[0]}</p>}
      </div>
      <Field id="rv-title" label="Headline"><Input id="rv-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field id="rv-body" label="Your review" required error={errors.body}><Textarea id="rv-body" rows={5} value={body} onChange={(e) => setBody(e.target.value)} aria-invalid={!!errors.body} /></Field>
      <div><p className="mb-2 text-[13px] font-medium">Photos in your space (optional)</p><ImageUploader value={images} onChange={setImages} bucket="reviews" max={4} label="Photos" /></div>
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} {initial ? "Update review" : "Submit review"}</Button>
        {initial && allowDelete && (
          <Button type="button" variant="ghost" className="text-destructive" disabled={pending} onClick={() => start(async () => { const r = await deleteReview(initial.id); if (r.ok) toast.success(r.message); else toast.error(r.error) })}>Delete</Button>
        )}
      </div>
    </form>
  )
}
