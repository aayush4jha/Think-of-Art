"use server"

import { revalidateTag } from "next/cache"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { PUBLIC_SETTINGS_KEYS, settingsSchemas, type SettingsKey } from "@/lib/settings-schema"
import { assertAdmin } from "@/server/auth"
import { audit } from "@/server/services/audit"
import { SETTINGS_TAG } from "@/server/settings"
import { toActionError } from "@/server/errors"
import type { Json } from "@/types/database"

const KEYS = Object.keys(settingsSchemas) as SettingsKey[]

export async function saveSettings(key: SettingsKey, value: unknown): Promise<ActionResult> {
  if (!z.enum(KEYS as [SettingsKey, ...SettingsKey[]]).safeParse(key).success) return fail("Unknown settings group.")
  const parsed = settingsSchemas[key].safeParse(value)
  if (!parsed.success) return fromZodError(parsed.error)
  const data = parsed.data as Record<string, unknown>
  if (key === "shipping") {
    const s = data as { standard_days_min: number; standard_days_max: number; express_days_min: number; express_days_max: number }
    if (s.standard_days_min > s.standard_days_max) return fail("Standard delivery: minimum days must not exceed maximum.", { standard_days_max: ["Must be ≥ minimum"] })
    if (s.express_days_min > s.express_days_max) return fail("Express delivery: minimum days must not exceed maximum.", { express_days_max: ["Must be ≥ minimum"] })
  }
  try {
    const viewer = await assertAdmin()
    const supabase = await createClient()
    const { data: before } = await supabase.from("platform_settings").select("value").eq("key", key).maybeSingle()
    const { error } = await supabase
      .from("platform_settings")
      .upsert({ key, value: data as NonNullable<Json>, is_public: PUBLIC_SETTINGS_KEYS.includes(key), updated_by: viewer.id }, { onConflict: "key" })
    if (error) throw error
    const prev = (before?.value ?? {}) as Record<string, unknown>
    const changed = Object.keys(data).filter((k) => JSON.stringify(prev[k]) !== JSON.stringify(data[k]))
    await audit(viewer, "settings.update", "platform_settings", key, `${key}: ${changed.join(", ") || "no changes"}`, { changed })
    revalidateTag(SETTINGS_TAG, "max")
    return ok(undefined, "Settings saved")
  } catch (err) {
    return toActionError(err)
  }
}
