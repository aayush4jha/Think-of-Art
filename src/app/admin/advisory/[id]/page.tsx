import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { signedUrl } from "@/server/services/uploads"
import { PageHeader, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { ActionButton } from "@/components/admin/sales/action-button"
import { AssignForm, RespondForm } from "@/components/admin/sales/ops-forms"
import { requireAdvisorOrStaffPage } from "@/components/admin/sales/guards"
import { assignAdvisory, respondToAdvisory, setAdvisoryStatus } from "@/server/actions/admin/advisory"
import { formatDateTime, formatPrice } from "@/lib/format"

export const metadata: Metadata = { title: "Advisory request" }

export default function AdvisoryDetailPage(props: PageProps<"/admin/advisory/[id]">) {
  return <Suspense fallback={<AdminSkeleton />}><Detail {...props} /></Suspense>
}

async function Detail({ params }: PageProps<"/admin/advisory/[id]">) {
  await requireAdvisorOrStaffPage()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const { data: r } = await supabase
    .from("advisory_requests")
    .select("*, advisory_recommendations(artwork_id, sort_order, artwork:artworks(id, title, price_paise, sale_price_paise, artwork_images(url, is_primary)))")
    .eq("id", id)
    .maybeSingle()
  if (!r) notFound()

  // Team members who can take advisory work (admin client: advisors can't read others' roles under RLS)
  const db = createAdminClient()
  const { data: roles } = await db.from("user_roles").select("user_id").in("role", ["advisor", "staff", "admin"])
  const ids = [...new Set((roles ?? []).map((x) => x.user_id))]
  const { data: people } = ids.length ? await db.from("profiles").select("id, full_name, email").in("id", ids) : { data: [] }
  const members = (people ?? []).map((p) => ({ id: p.id, name: p.full_name ?? p.email ?? p.id }))
  const images = await Promise.all(r.reference_image_paths.map((p) => signedUrl("advisory", p)))
  const picks = [...r.advisory_recommendations]
    .sort((a, b) => a.sort_order - b.sort_order)
    .filter((x) => x.artwork)
    .map((x) => ({ id: x.artwork!.id, title: x.artwork!.title, price: x.artwork!.sale_price_paise ?? x.artwork!.price_paise, image: x.artwork!.artwork_images.find((i) => i.is_primary)?.url ?? x.artwork!.artwork_images[0]?.url ?? null }))

  const facts: [string, React.ReactNode][] = [
    ["Room", r.room_type],
    ["Wall", r.wall_width_cm || r.wall_height_cm ? `${r.wall_width_cm ?? "?"} × ${r.wall_height_cm ?? "?"} cm` : "—"],
    ["Budget", r.budget_min_paise != null || r.budget_max_paise != null ? `${formatPrice(r.budget_min_paise ?? 0)} – ${r.budget_max_paise ? formatPrice(r.budget_max_paise) : "open"}` : "—"],
    ["Interior style", r.interior_style ?? "—"],
    ["Styles", r.preferred_styles.join(", ") || "—"],
    ["Colours", r.preferred_colors.join(", ") || "—"],
    ["Mediums", r.preferred_mediums.join(", ") || "—"],
    ["Phone", r.phone ?? "—"],
  ]

  return (
    <>
      <PageHeader
        back={{ href: "/admin/advisory", label: "Art advisory" }}
        title={r.name}
        description={<>{r.email} · received {formatDateTime(r.created_at)}</>}
        actions={
          <>
            <StatusBadge status={r.status} className="h-9 px-3" />
            {r.status !== "in_progress" && r.status !== "closed" && <ActionButton action={setAdvisoryStatus.bind(null, r.id, "in_progress")} label="Mark in progress" />}
            {r.status !== "closed" && <ActionButton action={setAdvisoryStatus.bind(null, r.id, "closed")} label="Close" confirm={{ title: "Close this request?", description: "It will be hidden from the open queue." }} />}
            {r.status === "closed" && <ActionButton action={setAdvisoryStatus.bind(null, r.id, "in_progress")} label="Reopen" />}
          </>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[1fr_380px] [&>*]:min-w-0">
        <div className="space-y-5">
          <section className="border border-hairline bg-white p-5">
            <h2 className="mb-3 text-sm font-medium">Brief</h2>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {facts.map(([k, v]) => <div key={k} className="flex gap-3"><dt className="w-28 shrink-0 text-stone">{k}</dt><dd>{v}</dd></div>)}
            </dl>
            {r.requirements && <p className="mt-4 border-l-2 border-brass pl-3 text-sm whitespace-pre-line">{r.requirements}</p>}
            {images.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {images.map((u, k) => u && (
                  <a key={k} href={u} target="_blank" rel="noopener noreferrer" className="block size-28 overflow-hidden border border-hairline bg-wall">
                    {/* Signed URLs are short-lived and not optimisable by next/image */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt={`Reference photo ${k + 1}`} className="size-full object-cover" />
                  </a>
                ))}
              </div>
            )}
          </section>
          <section className="border border-hairline bg-white p-5">
            <h2 className="mb-1 text-sm font-medium">{r.responded_at ? "Update the shortlist" : "Respond with a shortlist"}</h2>
            {r.responded_at && <p className="mb-3 text-xs text-stone">Last responded {formatDateTime(r.responded_at)}</p>}
            <RespondForm action={respondToAdvisory.bind(null, r.id)} initialMessage={r.response_message ?? ""} initialPicks={picks} />
          </section>
        </div>
        <section className="h-fit border border-hairline bg-white p-5">
          <h2 className="mb-3 text-sm font-medium">Assignment</h2>
          <AssignForm action={assignAdvisory.bind(null, r.id)} members={members} current={r.assigned_to} />
        </section>
      </div>
    </>
  )
}
