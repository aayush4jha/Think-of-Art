"use server"

import { z } from "zod"
import { createAdminClient } from "@/lib/supabase/admin"
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result"
import { normalizeIndianPhone } from "@/lib/india"
import { ROOM_TYPES, INTERIOR_STYLES } from "@/lib/constants"
import { getViewer } from "@/server/auth"
import { getSettings } from "@/server/settings"
import { rateLimit } from "@/server/services/rate-limit"
import { storeUpload } from "@/server/services/uploads"
import { sendEmail } from "@/server/email/send"
import { adminEmailRecipients, notifyAdmins } from "@/server/services/notify"
import { toActionError } from "@/server/errors"

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: z.string().trim().optional().refine((v) => !v || normalizeIndianPhone(v), "Enter a valid mobile number"),
  roomType: z.enum(ROOM_TYPES, { message: "Choose a room" }),
  wallWidthCm: z.coerce.number().positive().max(5000).optional(),
  wallHeightCm: z.coerce.number().positive().max(5000).optional(),
  styles: z.array(z.string().max(40)).max(12),
  colors: z.array(z.string().max(30)).max(12),
  mediums: z.array(z.string().max(40)).max(12),
  interiorStyle: z.enum(INTERIOR_STYLES).optional(),
  budgetMin: z.coerce.number().min(0).max(100_000_000).optional(),
  budgetMax: z.coerce.number().min(0).max(100_000_000).optional(),
  requirements: z.string().trim().max(3000).optional(),
}).refine((d) => !d.budgetMin || !d.budgetMax || d.budgetMin <= d.budgetMax, { message: "Maximum budget must be higher than minimum", path: ["budgetMax"] })

export async function submitAdvisoryRequest(_: unknown, formData: FormData): Promise<ActionResult> {
  if (formData.get("website")) return ok(undefined, "Thank you!") // honeypot
  const raw = {
    name: formData.get("name"), email: formData.get("email"), phone: formData.get("phone") || undefined,
    roomType: formData.get("roomType"), wallWidthCm: formData.get("wallWidthCm") || undefined, wallHeightCm: formData.get("wallHeightCm") || undefined,
    styles: formData.getAll("styles"), colors: formData.getAll("colors"), mediums: formData.getAll("mediums"),
    interiorStyle: formData.get("interiorStyle") || undefined, budgetMin: formData.get("budgetMin") || undefined, budgetMax: formData.get("budgetMax") || undefined,
    requirements: formData.get("requirements") || undefined,
  }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) return fromZodError(parsed.error)
  const files = formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 5)
  try {
    await rateLimit("advisory", 4, 3600)
    const viewer = await getViewer()
    const d = parsed.data
    const db = createAdminClient()
    const { data: req, error } = await db.from("advisory_requests").insert({
      user_id: viewer?.id ?? null, name: d.name, email: d.email, phone: d.phone ? normalizeIndianPhone(d.phone) : null,
      room_type: d.roomType, wall_width_cm: d.wallWidthCm ?? null, wall_height_cm: d.wallHeightCm ?? null,
      preferred_styles: d.styles, preferred_colors: d.colors, preferred_mediums: d.mediums, interior_style: d.interiorStyle ?? null,
      budget_min_paise: d.budgetMin != null ? Math.round(d.budgetMin * 100) : null, budget_max_paise: d.budgetMax != null ? Math.round(d.budgetMax * 100) : null,
      requirements: d.requirements ?? null,
    }).select("id").single()
    if (error) throw error
    // Reference photos go to the private advisory bucket, foldered by request id
    const paths: string[] = []
    for (const f of files) {
      try {
        paths.push((await storeUpload(f, "advisory", `requests/${req.id}`)).path)
      } catch (e) {
        return fail(`Your request was saved, but a photo could not be uploaded: ${(e as Error).message}`)
      }
    }
    if (paths.length) await db.from("advisory_requests").update({ reference_image_paths: paths }).eq("id", req.id)
    await sendEmail({ to: d.email, template: "advisory_received", data: { name: d.name }, related: { type: "advisory", id: req.id } })
    const settings = await getSettings()
    await notifyAdmins({ title: `New art advisory request from ${d.name}`, body: `${d.roomType}${d.budgetMax ? ` · up to ₹${d.budgetMax.toLocaleString("en-IN")}` : ""}`, link: `/admin/advisory/${req.id}`, type: "advisory" })
    if (settings.notifications.admin_new_advisory) {
      await sendEmail({ to: await adminEmailRecipients(), template: "inquiry_received", data: { name: "team", subject: `Advisory request from ${d.name}` }, related: { type: "advisory", id: req.id } })
    }
    return ok(undefined, "Thank you — an advisor will send you a personal shortlist within two working days.")
  } catch (err) {
    return toActionError(err, "Could not send your request. Please try again.")
  }
}
