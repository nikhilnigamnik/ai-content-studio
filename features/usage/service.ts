import { randomUUID } from "node:crypto";

import { and, count, gte, isNotNull, sql, sum } from "drizzle-orm";

import { db } from "@/lib/db";
import { jobs } from "@/lib/db-schema";
import { usageEvents, waMessages } from "@/lib/db-schema-platform";
import { createLogger } from "@/lib/logger";

import { claudeCostUsd, fluxCostUsd, type TokenUsage } from "./cost";

const log = createLogger("usage");

// Recording never fails the call it measures
function insert(values: Omit<typeof usageEvents.$inferInsert, "id">): void {
  try {
    db.insert(usageEvents).values({ id: randomUUID(), ...values }).run();
  } catch (error) {
    log.warn("Could not record usage", error);
  }
}

export function recordClaudeUsage(feature: string, model: string, usage: TokenUsage): void {
  insert({ kind: "claude", feature, model, ...usage, costUsd: claudeCostUsd(model, usage) });
}

export function recordImageUsage(feature: string, model: string, outputMegapixels: number, inputMegapixels: number): void {
  insert({ kind: "image", feature, model, megapixels: outputMegapixels, costUsd: fluxCostUsd(outputMegapixels, inputMegapixels) });
}

export interface UsageRow {
  month: string;
  kind: string;
  feature: string;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

const monthOf = (column: typeof usageEvents.createdAt | typeof jobs.finishedAt | typeof waMessages.sentAt) =>
  sql<string>`strftime('%Y-%m', ${column} / 1000, 'unixepoch', 'localtime')`;

export function usageByFeature(since: Date): UsageRow[] {
  const month = monthOf(usageEvents.createdAt);
  return db
    .select({
      month,
      kind: usageEvents.kind,
      feature: usageEvents.feature,
      calls: count(),
      inputTokens: sql<number>`coalesce(sum(${usageEvents.inputTokens} + ${usageEvents.cacheReadTokens} + ${usageEvents.cacheWriteTokens}), 0)`,
      outputTokens: sql<number>`coalesce(sum(${usageEvents.outputTokens}), 0)`,
      costUsd: sql<number>`coalesce(sum(${usageEvents.costUsd}), 0)`,
    })
    .from(usageEvents)
    .where(gte(usageEvents.createdAt, since))
    .groupBy(month, usageEvents.kind, usageEvents.feature)
    .orderBy(sql`1 desc`, sql`7 desc`)
    .all();
}

export interface MonthCount {
  month: string;
  value: number;
}

export function whatsappSentByMonth(since: Date): MonthCount[] {
  const month = monthOf(waMessages.sentAt);
  return db
    .select({ month, value: count() })
    .from(waMessages)
    .where(and(isNotNull(waMessages.sentAt), gte(waMessages.sentAt, since)))
    .groupBy(month)
    .orderBy(sql`1 desc`)
    .all();
}

// Minutes the Mac spent on proxy and render jobs, from the job queue's own timings
export function encodeMinutesByMonth(since: Date): MonthCount[] {
  const month = monthOf(jobs.finishedAt);
  return db
    .select({ month, value: sql<number>`coalesce(sum(${jobs.finishedAt} - ${jobs.startedAt}), 0) / 60000.0` })
    .from(jobs)
    .where(and(sql`${jobs.type} in ('render', 'proxy')`, sql`${jobs.status} = 'done'`, isNotNull(jobs.startedAt), gte(jobs.finishedAt, since)))
    .groupBy(month)
    .orderBy(sql`1 desc`)
    .all();
}

export function totalCostSince(since: Date): number {
  const row = db.select({ total: sum(usageEvents.costUsd) }).from(usageEvents).where(gte(usageEvents.createdAt, since)).get();
  return Number(row?.total ?? 0);
}
