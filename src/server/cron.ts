import "server-only"
import { timingSafeEqual } from "node:crypto"
import type { NextRequest } from "next/server"
import { env } from "@/server/env"

/** Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`. */
export function isAuthorizedCron(request: NextRequest) {
  const secret = env.CRON_SECRET
  const header = request.headers.get("authorization") ?? ""
  const expected = `Bearer ${secret}`
  return Boolean(secret) && header.length === expected.length && timingSafeEqual(Buffer.from(header), Buffer.from(expected))
}
