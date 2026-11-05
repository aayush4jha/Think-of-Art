"use server"

import { fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { artworkInputSchema } from "@/lib/validation/artwork"
import { assertStaff } from "@/server/auth"
import { saveArtwork } from "@/server/services/artwork-editor"
import { audit } from "@/server/services/audit"
import { toActionError } from "@/server/errors"

export async function saveArtworkAsStaff(payload: unknown): Promise<ActionResult<{ id: string; slug: string; status: string }>> {
  const parsed = artworkInputSchema.safeParse(payload)
  if (!parsed.success) return fromZodError(parsed.error)
  try {
    const viewer = await assertStaff()
    const saved = await saveArtwork(parsed.data, viewer)
    await audit(viewer, parsed.data.id ? "artwork.update" : "artwork.create", "artwork", saved.id, `${parsed.data.title} (${saved.status})`)
    return ok(saved, "Artwork saved")
  } catch (err) {
    return toActionError(err, "Could not save the artwork.")
  }
}
