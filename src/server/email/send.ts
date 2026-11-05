import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import { env, integrations, siteUrl } from "@/server/env"
import { getSettings } from "@/server/settings"
import { renderEmail, type EmailTemplates, type TemplateName } from "./templates"

export type SendResult = { status: "sent" | "failed" | "skipped"; id?: string; error?: string }

/**
 * Send a transactional email through Resend. When no provider is configured
 * the email is recorded with status "skipped" — it is never reported as sent.
 * Never throws: email problems must not break checkout or admin flows.
 */
export async function sendEmail<T extends TemplateName>(opts: {
  to: string | string[]
  template: T
  data: EmailTemplates[T]
  related?: { type: string; id: string }
}): Promise<SendResult> {
  const recipients = (Array.isArray(opts.to) ? opts.to : [opts.to]).filter(Boolean)
  if (recipients.length === 0) return { status: "skipped", error: "no recipients" }

  let result: SendResult
  let subject = opts.template as string
  try {
    const settings = await getSettings()
    const rendered = renderEmail(opts.template, opts.data, {
      siteName: settings.general.site_name,
      siteUrl,
      supportEmail: settings.general.support_email,
    })
    subject = rendered.subject

    if (!integrations.email) {
      if (process.env.NODE_ENV !== "production") {
        console.info(`[email:skipped] ${opts.template} → ${recipients.join(", ")} — "${rendered.subject}" (RESEND_API_KEY not set)`)
      }
      result = { status: "skipped", error: "Email provider not configured" }
    } else {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: recipients,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          reply_to: settings.email.reply_to,
        }),
        signal: AbortSignal.timeout(10_000),
      })
      const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string }
      result = res.ok && body.id ? { status: "sent", id: body.id } : { status: "failed", error: body.message ?? `HTTP ${res.status}` }
    }
  } catch (err) {
    result = { status: "failed", error: err instanceof Error ? err.message : String(err) }
  }

  const { error } = await createAdminClient()
    .from("email_log")
    .insert(
      recipients.map((to) => ({
        to_email: to,
        template: opts.template,
        subject,
        status: result.status,
        provider: integrations.email ? "resend" : null,
        provider_message_id: result.id ?? null,
        error: result.error ?? null,
        related_type: opts.related?.type ?? null,
        related_id: opts.related?.id ?? null,
      }))
    )
  if (error) console.error("[email] failed to log", error.message)
  if (result.status === "failed") console.error(`[email] ${opts.template} failed`, result.error)
  return result
}
