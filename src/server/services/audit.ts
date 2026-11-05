import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import { getClientIp } from "@/server/request"
import type { Viewer } from "@/server/auth"
import type { Json } from "@/types/database"

export async function audit(
  actor: Pick<Viewer, "id" | "email">,
  action: string,
  entityType: string,
  entityId: string | null,
  summary?: string,
  metadata: Record<string, unknown> = {}
) {
  const { error } = await createAdminClient().from("admin_audit_logs").insert({
    actor_id: actor.id,
    actor_email: actor.email,
    action,
    entity_type: entityType,
    entity_id: entityId,
    summary: summary ?? null,
    metadata: metadata as unknown as NonNullable<Json>,
    ip_address: await getClientIp(),
  })
  if (error) console.error("[audit] failed to record", action, error.message)
}
