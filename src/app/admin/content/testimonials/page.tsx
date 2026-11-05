import { Suspense } from "react"
import { createClient } from "@/lib/supabase/server"
import { AdminTable, PageHeader } from "@/components/admin/ui"
import { Empty } from "@/components/admin/catalog/common"
import { OrderControls, TestimonialDialog } from "@/components/admin/catalog/content-ui"
import { StarRating } from "@/components/common/star-rating"

export const metadata = { title: "Testimonials" }

export default function TestimonialsPage() {
  return (
    <>
      <PageHeader title="Testimonials" description="Collector quotes shown on the homepage." actions={<TestimonialDialog />} />
      <Suspense fallback={<div className="h-64 animate-pulse bg-muted" />}><List /></Suspense>
    </>
  )
}

async function List() {
  const supabase = await createClient()
  const { data } = await supabase.from("testimonials").select("id, author_name, author_location, quote, rating, avatar_url, is_active").order("sort_order")
  const rows = data ?? []
  return (
    <AdminTable head={<tr><th>Quote</th><th>Author</th><th>Rating</th><th className="text-right">Edit · order · visible</th></tr>} empty={rows.length === 0 ? <Empty>No testimonials yet.</Empty> : undefined}>
      {rows.map((t, i) => (
        <tr key={t.id} className={t.is_active ? undefined : "opacity-60"}>
          <td className="max-w-md"><p className="line-clamp-2">{t.quote}</p></td>
          <td>{t.author_name}<span className="block text-xs text-stone">{t.author_location}</span></td>
          <td>{t.rating ? <StarRating value={t.rating} size={12} /> : "—"}</td>
          <td><div className="flex items-center justify-end gap-1"><TestimonialDialog initial={t} /><OrderControls table="testimonials" id={t.id} first={i === 0} last={i === rows.length - 1} active={t.is_active} name={t.author_name} deletable /></div></td>
        </tr>
      ))}
    </AdminTable>
  )
}
