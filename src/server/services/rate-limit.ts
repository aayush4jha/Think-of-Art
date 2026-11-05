import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import { getClientIp } from "@/server/request"

export class RateLimitError extends Error {
  constructor(message = "Too many attempts. Please wait a moment and try again.") {
    super(message)
    this.name = "RateLimitError"
  }
}

/**
 * Fixed-window rate limit backed by Postgres, so it holds across serverless
 * instances. `subject` defaults to the client IP.
 */
export async function rateLimit(action: string, limit: number, windowSeconds: number, subject?: string) {
  const who = subject ?? (await getClientIp())
  const { data, error } = await createAdminClient().rpc("check_rate_limit", {
    p_key: `${action}:${who}`,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  })
  if (error) {
    // Fail open on infrastructure errors but make them visible
    console.error("[rate-limit] check failed", error.message)
    return
  }
  if (data === false) throw new RateLimitError()
}
