import "server-only"
import { createClient } from "@/lib/supabase/server"

export async function collectionFormOptions() {
  const supabase = await createClient()
  const [cats, terms] = await Promise.all([
    supabase.from("categories").select("slug, name").order("sort_order"),
    supabase.from("taxonomy_terms").select("slug, name, kind").neq("kind", "color").order("kind").order("sort_order"),
  ])
  return { categories: cats.data ?? [], terms: terms.data ?? [] }
}
