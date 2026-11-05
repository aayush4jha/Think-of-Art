import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { PageHeader, StatusBadge } from "@/components/admin/ui"
import { AdminSkeleton } from "@/components/admin/sales/skeleton"
import { ActionButton } from "@/components/admin/sales/action-button"
import { InquiryReplyForm } from "@/components/admin/sales/ops-forms"
import { requireAdvisorOrStaffPage } from "@/components/admin/sales/guards"
import { replyToInquiry, setInquiryStatus } from "@/server/actions/admin/advisory"
import { formatDateTime } from "@/lib/format"

export const metadata: Metadata = { title: "Inquiry" }

export default function InquiryPage(props: PageProps<"/admin/inquiries/[id]">) {
  return <Suspense fallback={<AdminSkeleton />}><Inquiry {...props} /></Suspense>
}

async function Inquiry({ params }: PageProps<"/admin/inquiries/[id]">) {
  await requireAdvisorOrStaffPage()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const { data: q } = await supabase.from("inquiries").select("*, artwork:artworks(id, title, slug)").eq("id", id).maybeSingle()
  if (!q) notFound()
  return (
    <>
      <PageHeader
        back={{ href: "/admin/inquiries", label: "Inquiries" }}
        title={q.subject ?? "Inquiry"}
        description={<>{q.name} · <a href={`mailto:${q.email}`} className="underline">{q.email}</a>{q.phone ? ` · ${q.phone}` : ""} · {formatDateTime(q.created_at)}</>}
        actions={<><StatusBadge status={q.status} className="h-9 px-3" />{q.status !== "closed" ? <ActionButton action={setInquiryStatus.bind(null, q.id, "closed")} label="Close" /> : <ActionButton action={setInquiryStatus.bind(null, q.id, "in_progress")} label="Reopen" />}</>}
      />
      <div className="max-w-3xl space-y-5">
        <section className="border border-hairline bg-white p-5">
          <p className="eyebrow mb-2 capitalize">{q.type} inquiry</p>
          {q.artwork && <p className="mb-3 text-sm">About: <Link href={`/artwork/${q.artwork.slug}`} target="_blank" className="underline">{q.artwork.title}</Link></p>}
          <p className="text-sm whitespace-pre-line">{q.message}</p>
        </section>
        {q.staff_reply && (
          <section className="border border-hairline bg-wall/50 p-5">
            <p className="eyebrow mb-2">Our reply · {formatDateTime(q.replied_at)}</p>
            <p className="text-sm whitespace-pre-line">{q.staff_reply}</p>
          </section>
        )}
        <section className="border border-hairline bg-white p-5">
          <InquiryReplyForm action={replyToInquiry.bind(null, q.id)} />
        </section>
      </div>
    </>
  )
}
