import type { ZodError } from "zod"

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> }

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message }
}

export function fail(error: string, fieldErrors?: Record<string, string[]>): ActionResult<never> {
  return { ok: false, error, fieldErrors }
}

export function fromZodError(error: ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string[]> = {}
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form"
    ;(fieldErrors[key] ??= []).push(issue.message)
  }
  const first = error.issues[0]?.message ?? "Please check the highlighted fields"
  return { ok: false, error: first, fieldErrors }
}

/** Convert FormData into a plain object; repeated keys become arrays. */
export function formDataToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of fd.entries()) {
    if (key.startsWith("$ACTION")) continue
    const v = typeof value === "string" ? value : value
    if (key in out) {
      const prev = out[key]
      out[key] = Array.isArray(prev) ? [...prev, v] : [prev, v]
    } else {
      out[key] = v
    }
  }
  return out
}
