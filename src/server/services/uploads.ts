import "server-only"
import { randomUUID } from "node:crypto"
import sharp from "sharp"
import { createAdminClient } from "@/lib/supabase/admin"
import { UserFacingError } from "@/server/errors"

export type UploadBucket = "artworks" | "cms" | "reviews" | "avatars" | "advisory"

/** Storage folder for catalogue (artwork) images. */
export const CATALOG_FOLDER = "catalog"

const LIMITS: Record<UploadBucket, { maxBytes: number; maxSide: number; allowPdf?: boolean }> = {
  artworks: { maxBytes: 15 * 1024 * 1024, maxSide: 3200 },
  cms: { maxBytes: 10 * 1024 * 1024, maxSide: 3000 },
  reviews: { maxBytes: 5 * 1024 * 1024, maxSide: 1800 },
  avatars: { maxBytes: 2 * 1024 * 1024, maxSide: 800 },
  advisory: { maxBytes: 10 * 1024 * 1024, maxSide: 2400 },
}

/** Identify the real file type from magic bytes — never trust the extension or MIME header. */
export function sniffImageType(buf: Buffer): "jpeg" | "png" | "webp" | "avif" | "pdf" | null {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg"
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png"
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp"
  if (buf.toString("ascii", 4, 8) === "ftyp" && /^(avif|avis)$/.test(buf.toString("ascii", 8, 12))) return "avif"
  if (buf.toString("ascii", 0, 5) === "%PDF-") return "pdf"
  return null
}

export type StoredFile = { path: string; url: string | null; width: number | null; height: number | null; bucket: UploadBucket }

/**
 * Validate and store an upload. Images are decoded and re-encoded (auto-rotated,
 * EXIF/GPS stripped, longest side capped), which also defeats polyglot files.
 * `folder` must be decided by the caller from the authenticated identity.
 */
export async function storeUpload(file: File, bucket: UploadBucket, folder: string): Promise<StoredFile> {
  const limit = LIMITS[bucket]
  if (!(file instanceof File) || file.size === 0) throw new UserFacingError("Please choose a file to upload.")
  if (file.size > limit.maxBytes) throw new UserFacingError(`Files must be smaller than ${Math.round(limit.maxBytes / 1024 / 1024)} MB.`)
  if (!/^[a-z0-9-]+(\/[a-z0-9-]+)*$/i.test(folder)) throw new Error("Invalid upload folder")

  const input = Buffer.from(await file.arrayBuffer())
  const kind = sniffImageType(input)
  if (!kind || (kind === "pdf" && !limit.allowPdf)) throw new UserFacingError("Only JPEG, PNG, WebP or AVIF images are accepted.")

  const db = createAdminClient()
  let body: Buffer
  let contentType: string
  let ext: string
  let width: number | null = null
  let height: number | null = null

  if (kind === "pdf") {
    body = input
    contentType = "application/pdf"
    ext = "pdf"
  } else {
    try {
      const img = sharp(input, { failOn: "error", limitInputPixels: 120_000_000 }).rotate()
      const meta = await img.metadata()
      if (!meta.width || !meta.height) throw new Error("no dimensions")
      if (Math.min(meta.width, meta.height) < 200) throw new UserFacingError("Images must be at least 200 px on the shortest side.")
      const out = await img
        .resize({ width: limit.maxSide, height: limit.maxSide, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 90, mozjpeg: true })
        .toBuffer({ resolveWithObject: true })
      body = out.data
      width = out.info.width
      height = out.info.height
      contentType = "image/jpeg"
      ext = "jpg"
    } catch (err) {
      if (err instanceof UserFacingError) throw err
      throw new UserFacingError("This image could not be read. Please upload a different file.")
    }
  }

  const path = `${folder}/${randomUUID()}.${ext}`
  const { error } = await db.storage.from(bucket).upload(path, body, { contentType, cacheControl: "31536000", upsert: false })
  if (error) throw new Error(`storage upload failed: ${error.message}`)
  const isPublic = ["artworks", "cms", "reviews", "avatars"].includes(bucket)
  return { path, url: isPublic ? db.storage.from(bucket).getPublicUrl(path).data.publicUrl : null, width, height, bucket }
}

/** Short-lived signed URL for private buckets (advisory reference photos). */
export async function signedUrl(bucket: UploadBucket, path: string, seconds = 600) {
  const { data } = await createAdminClient().storage.from(bucket).createSignedUrl(path, seconds)
  return data?.signedUrl ?? null
}

export async function removeStoredFile(bucket: UploadBucket, path: string) {
  await createAdminClient().storage.from(bucket).remove([path])
}
