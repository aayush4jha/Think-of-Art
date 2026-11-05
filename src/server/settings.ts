import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { createAdminClient } from "@/lib/supabase/admin"
import { DEFAULT_SETTINGS, parseSetting, type Settings, type SettingsKey } from "@/lib/settings-schema"

export const SETTINGS_TAG = "settings"

/** All platform settings, validated and cached; invalidated by tag on update. Server-only. */
export async function getSettings(): Promise<Settings> {
  "use cache"
  cacheLife("hours")
  cacheTag(SETTINGS_TAG)

  const { data, error } = await createAdminClient().from("platform_settings").select("key, value")
  if (error) {
    console.error("[settings] failed to load, using defaults", error.message)
    return DEFAULT_SETTINGS
  }
  const stored = new Map((data ?? []).map((row) => [row.key, row.value]))
  const out = {} as Record<SettingsKey, unknown>
  for (const key of Object.keys(DEFAULT_SETTINGS) as SettingsKey[]) {
    out[key] = parseSetting(key, stored.get(key))
  }
  return out as Settings
}

export async function getSetting<K extends SettingsKey>(key: K): Promise<Settings[K]> {
  return (await getSettings())[key]
}
