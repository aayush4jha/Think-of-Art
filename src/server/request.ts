import "server-only"
import { headers, cookies } from "next/headers"

export const SESSION_COOKIE = "toa_sid"

export async function getClientIp(): Promise<string> {
  const h = await headers()
  return (h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown").slice(0, 64)
}

/** Anonymous analytics session id (set by the proxy). */
export async function getSessionId(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null
}
