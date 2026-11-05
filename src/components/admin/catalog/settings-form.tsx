"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Field } from "@/components/forms/field"
import { ImageUploader } from "@/components/forms/image-uploader"
import type { Settings } from "@/lib/settings-schema"
import { SETTINGS_FIELDS, type EditableSettingsKey } from "./settings-fields"
import { saveSettings } from "@/server/actions/admin/settings"

export function SettingsForm<K extends EditableSettingsKey>({ settingsKey, value }: { settingsKey: K; value: Settings[K] }) {
  const router = useRouter()
  const desc = SETTINGS_FIELDS[settingsKey]
  const [pending, start] = useTransition()
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const initial = value as Record<string, unknown>
  const [v, setV] = useState<Record<string, string | boolean>>(() =>
    Object.fromEntries(
      desc.fields.map((f) => {
        const raw = initial[f.name]
        if (f.type === "bool") return [f.name, Boolean(raw)]
        if (f.type === "money") return [f.name, raw == null ? "" : String(Number(raw) / 100)]
        if (f.type === "list") return [f.name, Array.isArray(raw) ? raw.join(", ") : ""]
        return [f.name, raw == null ? "" : String(raw)]
      })
    )
  )

  const submit = () =>
    start(async () => {
      setErrors({})
      const out: Record<string, unknown> = { ...initial }
      for (const f of desc.fields) {
        const x = v[f.name]
        if (f.type === "bool") out[f.name] = Boolean(x)
        else if (f.type === "money") out[f.name] = Math.round(Number(x || 0) * 100)
        else if (f.type === "number") out[f.name] = Number(x)
        else if (f.type === "list") out[f.name] = String(x).split(",").map((s) => s.trim()).filter(Boolean)
        else if (f.type === "image" || f.type === "url") out[f.name] = x ? String(x) : null
        else if (f.type !== "readonly") out[f.name] = String(x)
      }
      const res = await saveSettings(settingsKey, out)
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {})
        toast.error(res.error)
        return
      }
      toast.success(res.message)
      router.refresh()
    })

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }} className="border border-hairline bg-white p-5 sm:p-6">
      <h2 className="font-display text-2xl">{desc.title}</h2>
      <p className="mt-1 text-sm text-stone">{desc.description}</p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {desc.fields.map((f) => {
          const id = `st-${f.name}`
          const err = errors[f.name]
          if (f.type === "bool") {
            return (
              <label key={f.name} className="flex items-start gap-3 text-sm sm:col-span-2">
                <Switch checked={Boolean(v[f.name])} onCheckedChange={(c) => setV({ ...v, [f.name]: c })} className="mt-0.5" />
                <span>{f.label}{f.hint && <span className="block text-xs text-stone">{f.hint}</span>}</span>
              </label>
            )
          }
          if (f.type === "image") {
            const url = String(v[f.name] ?? "")
            return (
              <div key={f.name} className="sm:col-span-2">
                <p className="mb-2 text-[13px] font-medium">{f.label}</p>
                <ImageUploader value={url ? [{ path: null, url, width: null, height: null, alt: "" }] : []} onChange={(x) => setV({ ...v, [f.name]: x.slice(-1)[0]?.url ?? "" })} bucket="cms" max={1} label={f.label} />
                {f.hint && <p className="mt-1 text-xs text-stone">{f.hint}</p>}
                {err && <p className="mt-1 text-xs text-destructive">{err[0]}</p>}
              </div>
            )
          }
          return (
            <Field key={f.name} id={id} label={f.label} hint={f.hint} error={err} className={f.type === "textarea" || f.type === "list" ? "sm:col-span-2" : undefined}>
              {f.type === "textarea" ? (
                <Textarea id={id} rows={3} value={String(v[f.name])} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
              ) : f.type === "select" ? (
                <select id={id} value={String(v[f.name])} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} className="h-11 w-full border border-input bg-white px-3 text-sm">
                  {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <Input id={id} type={f.type === "email" ? "email" : "text"} inputMode={f.type === "number" || f.type === "money" ? "decimal" : undefined} readOnly={f.type === "readonly"} value={String(v[f.name])} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} aria-invalid={!!err} />
              )}
            </Field>
          )
        })}
      </div>
      <div className="mt-6 flex justify-end"><Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save {desc.title.toLowerCase()}</Button></div>
    </form>
  )
}
