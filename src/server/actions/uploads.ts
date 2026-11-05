"use server"

import { fail, ok, type ActionResult } from "@/lib/action-result"
import { assertUser } from "@/server/auth"
import { rateLimit } from "@/server/services/rate-limit"
import { CATALOG_FOLDER, storeUpload, type StoredFile, type UploadBucket } from "@/server/services/uploads"
import { toActionError } from "@/server/errors"

/**
 * Upload an image on behalf of the signed-in user. The storage folder is
 * derived from the user's identity (reviews, avatars) or fixed for staff
 * catalogue and content images — never from client input.
 */
export async function uploadImage(formData: FormData): Promise<ActionResult<StoredFile>> {
  try {
    const viewer = await assertUser()
    await rateLimit("upload", 60, 600, viewer.id)
    const bucket = String(formData.get("bucket")) as UploadBucket
    const file = formData.get("file")
    if (!(file instanceof File)) return fail("Please choose a file.")

    let folder: string
    switch (bucket) {
      case "artworks":
        if (!viewer.isStaff) return fail("You do not have permission to upload catalogue images.")
        folder = CATALOG_FOLDER
        break
      case "cms":
        if (!viewer.isStaff) return fail("You do not have permission to upload content images.")
        folder = "uploads"
        break
      case "reviews":
      case "avatars":
        folder = viewer.id
        break
      default:
        return fail("Unsupported upload type.")
    }
    return ok(await storeUpload(file, bucket, folder))
  } catch (err) {
    return toActionError(err, "Upload failed. Please try again.")
  }
}
