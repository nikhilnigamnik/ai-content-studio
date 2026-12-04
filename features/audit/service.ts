import { randomUUID } from "node:crypto";

import { desc } from "drizzle-orm";

import { db } from "@/lib/db";
import { auditLog, type AuditEntry } from "@/lib/db-schema";

export type AuditActor = AuditEntry["actor"];

export function recordAudit(
  actor: AuditActor,
  action: string,
  target: string | null = null,
  details: Record<string, unknown> | null = null,
): void {
  db.insert(auditLog).values({ id: randomUUID(), actor, action, target, details }).run();
}

export function listAudit(limit = 200): AuditEntry[] {
  return db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(limit).all();
}
