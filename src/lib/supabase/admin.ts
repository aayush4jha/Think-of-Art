import "server-only"
import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"

let adminClient: ReturnType<typeof createClient<Database>> | null = null

/**
 * Service-role client. Bypasses RLS — only use after the caller has been
 * authorised in server code, for operations users must not perform directly
 * (orders, payments, guest carts, uploads, privileged functions).
 */
export function createAdminClient() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured")
  }
  adminClient ??= createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )
  return adminClient
}
