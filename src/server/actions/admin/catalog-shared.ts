import "server-only"
import { z } from "zod"

/** Shared Zod helpers for admin actions (not a server-action module). */
export const uuid = z.string().uuid()
export const slugSchema = z.string().trim().toLowerCase().min(2, "Enter a slug").max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens")
export const optText = (max: number) => z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null))
export const optUrl = z.string().trim().max(600).optional().nullable().transform((v) => (v ? v : null)).refine((v) => !v || /^https?:\/\//.test(v), "Enter a full URL starting with https://")
