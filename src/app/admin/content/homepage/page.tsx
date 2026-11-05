import Image from "next/image"
import Link from "next/link"
import { Suspense } from "react"
import { Pencil, Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { AdminTable, PageHeader, StatusBadge } from "@/components/admin/ui"
import { Empty } from "@/components/admin/catalog/common"
import { OrderControls, SectionDialog } from "@/components/admin/catalog/content-ui"
import { formatDateTime } from "@/lib/format"

export const metadata = { title: "Homepage" }

export default function HomepageContentPage() {
  return (
    <>
      <PageHeader title="Homepage" description="Order and configure homepage blocks, and manage hero slides, announcements and promos." actions={<Button asChild size="sm"><Link href="/admin/content/homepage/banners/new"><Plus /> New banner</Link></Button>} />
      <Suspense fallback={<div className="h-96 animate-pulse bg-muted" />}><Content /></Suspense>
    </>
  )
}

async function Content() {
  const supabase = await createClient()
  const [{ data: sections }, { data: banners }] = await Promise.all([
    supabase.from("homepage_sections").select("id, key, type, title, subtitle, config, is_active").order("sort_order"),
    supabase.from("homepage_banners").select("id, placement, title, eyebrow, image_url, cta_href, is_active, starts_at, ends_at").order("placement").order("sort_order"),
  ])
  const s = sections ?? []
  const now = currentTime()
  const live = (b: { is_active: boolean; starts_at: string | null; ends_at: string | null }) =>
    !b.is_active ? "inactive" : b.starts_at && new Date(b.starts_at).getTime() > now ? "scheduled" : b.ends_at && new Date(b.ends_at).getTime() <= now ? "expired" : "active"

  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-3 font-display text-2xl">Sections</h2>
        <AdminTable head={<tr><th>Block</th><th>Heading</th><th>Options</th><th className="text-right">Edit · order · visible</th></tr>}>
          {s.map((x, i) => (
            <tr key={x.id} className={x.is_active ? undefined : "opacity-60"}>
              <td><span className="font-medium">{x.key}</span><span className="block text-xs text-stone">{x.type.replace(/_/g, " ")}</span></td>
              <td>{x.title ?? <span className="text-stone">—</span>}</td>
              <td className="max-w-[260px] truncate font-mono text-xs text-stone">{JSON.stringify(x.config)}</td>
              <td><div className="flex items-center justify-end gap-1"><SectionDialog section={x} /><OrderControls table="homepage_sections" id={x.id} first={i === 0} last={i === s.length - 1} active={x.is_active} name={x.key} /></div></td>
            </tr>
          ))}
        </AdminTable>
      </section>
      {(["hero", "announcement", "promo"] as const).map((placement) => {
        const list = (banners ?? []).filter((b) => b.placement === placement)
        return (
          <section key={placement}>
            <h2 className="mb-3 font-display text-2xl">{placement === "hero" ? "Hero slides" : placement === "announcement" ? "Announcement bar" : "Promo banners"}</h2>
            <AdminTable head={<tr><th>Banner</th><th>Link</th><th>Schedule</th><th>Status</th><th className="text-right">Edit · order · active</th></tr>} empty={list.length === 0 ? <Empty>None yet.</Empty> : undefined}>
              {list.map((b, i) => (
                <tr key={b.id}>
                  <td>
                    <span className="flex items-center gap-3">
                      {placement !== "announcement" && <span className="relative h-10 w-16 shrink-0 bg-wall">{b.image_url && <Image src={b.image_url} alt="" fill sizes="64px" className="object-cover" />}</span>}
                      <span className="font-medium">{b.title}</span>
                    </span>
                  </td>
                  <td className="text-xs text-stone">{b.cta_href ?? "—"}</td>
                  <td className="text-xs text-stone">{b.starts_at || b.ends_at ? `${b.starts_at ? formatDateTime(b.starts_at) : "now"} → ${b.ends_at ? formatDateTime(b.ends_at) : "no end"}` : "Always"}</td>
                  <td><StatusBadge status={live(b)} /></td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <Button asChild variant="ghost" size="icon-sm"><Link href={`/admin/content/homepage/banners/${b.id}`} aria-label={`Edit ${b.title}`}><Pencil /></Link></Button>
                      <OrderControls table="homepage_banners" id={b.id} first={i === 0} last={i === list.length - 1} active={b.is_active} name={b.title} deletable />
                    </div>
                  </td>
                </tr>
              ))}
            </AdminTable>
          </section>
        )
      })}
    </div>
  )
}

function currentTime() {
  return Date.now()
}
