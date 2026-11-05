import Link from "next/link"
import { Suspense } from "react"
import { CheckCircle2, CircleAlert, FlaskConical } from "lucide-react"
import { PageHeader } from "@/components/admin/ui"
import { SettingsForm } from "@/components/admin/catalog/settings-form"
import { SETTINGS_FIELDS, type EditableSettingsKey } from "@/components/admin/catalog/settings-fields"
import { requireAdminPage } from "@/server/auth"
import { integrations } from "@/server/env"
import { getSettings } from "@/server/settings"
import { cn } from "@/lib/utils"

export const metadata = { title: "Settings" }

const KEYS = Object.keys(SETTINGS_FIELDS) as EditableSettingsKey[]

export default function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  return (
    <>
      <PageHeader title="Settings" description="Store-wide configuration. Changes apply within seconds." />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Content searchParams={searchParams} /></Suspense>
    </>
  )
}

function Status({ ok, label, detail, test }: { ok: boolean; label: string; detail: string; test?: boolean }) {
  const Icon = ok ? CheckCircle2 : test ? FlaskConical : CircleAlert
  return (
    <li className="flex items-start gap-3 bg-white px-4 py-3">
      <Icon className={cn("mt-0.5 size-4 shrink-0", ok ? "text-success" : test ? "text-warning" : "text-stone")} />
      <span className="text-sm"><span className="font-medium">{label}</span><span className="block text-xs text-stone">{detail}</span></span>
    </li>
  )
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/settings">["searchParams"] }) {
  await requireAdminPage()
  const sp = await searchParams
  const tab = (KEYS.find((k) => k === sp.tab) ?? "general") as EditableSettingsKey
  const settings = await getSettings()
  return (
    <div className="grid gap-8 lg:grid-cols-[200px_1fr]">
      <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto lg:flex-col">
        {KEYS.map((k) => (
          <Link key={k} href={`/admin/settings?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={cn("shrink-0 px-3 py-2 text-sm", tab === k ? "bg-ink text-paper" : "text-ink/80 hover:bg-muted")}>{SETTINGS_FIELDS[k].title}</Link>
        ))}
      </nav>
      <div className="min-w-0 space-y-6">
        <SettingsForm key={tab} settingsKey={tab} value={settings[tab]} />
        <section>
          <h2 className="mb-2 text-sm font-medium">Integrations (configured through environment variables)</h2>
          <ul className="grid gap-px border border-hairline bg-hairline sm:grid-cols-2">
            <Status ok={integrations.razorpay} test={!integrations.razorpay && integrations.testPayments} label="Razorpay payments" detail={integrations.razorpay ? `Live keys set${integrations.razorpayWebhook ? " · webhook secret set" : " · webhook secret missing"}` : integrations.testPayments ? "Not configured — test gateway active (no money moves)" : "Not configured — online payment unavailable"} />
            <Status ok={integrations.email} label="Email (Resend)" detail={integrations.email ? "Sending enabled" : "Not configured — emails are logged as skipped"} />
            <Status ok={integrations.shiprocket} label="Shiprocket" detail={integrations.shiprocket ? "Connected" : "Not configured — enter tracking manually"} />
          </ul>
        </section>
      </div>
    </div>
  )
}
