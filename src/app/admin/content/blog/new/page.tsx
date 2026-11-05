import { PageHeader } from "@/components/admin/ui"
import { BlogForm } from "@/components/admin/catalog/content-ui"

export const metadata = { title: "New post" }

export default function NewPostPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="New post" back={{ href: "/admin/content/blog", label: "Blog" }} />
      <BlogForm />
    </div>
  )
}
