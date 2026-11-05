"use client"

import { ArtworkForm } from "@/components/artwork-editor/artwork-form"
import { saveArtworkAsStaff } from "@/server/actions/artwork-editor"
import type { ArtworkFormOptions, EditorArtwork } from "@/server/queries/editor"

/** Client wrapper so the redirect target can be a function (not serialisable from the server). */
export function AdminArtworkEditor({ options, initial }: { options: ArtworkFormOptions; initial?: EditorArtwork | null }) {
  return <ArtworkForm options={options} initial={initial} action={saveArtworkAsStaff} afterSavePath={(id) => `/admin/artworks/${id}`} />
}
