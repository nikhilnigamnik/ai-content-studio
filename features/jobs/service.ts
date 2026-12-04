import { randomUUID } from "node:crypto";

import { addSeconds } from "date-fns";
import { and, asc, desc, eq, lte, sql } from "drizzle-orm";

import { DEFAULT_MAX_ATTEMPTS, RETRY_BASE_DELAY_SEC } from "@/config/jobs";
import { db } from "@/lib/db";
import { jobs, type Job } from "@/lib/db-schema";

import type { FailJobResult, JobPayloads, JobType } from "./types";

interface EnqueueOptions {
  maxAttempts?: number;
  runAfter?: Date;
}

export function enqueueJob<T extends JobType>(
  type: T,
  payload: JobPayloads[T],
  options: EnqueueOptions = {},
): string {
  const id = randomUUID();
  db.insert(jobs)
    .values({
      id,
      type,
      payload: { ...payload },
      maxAttempts: options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS,
      runAfter: options.runAfter ?? new Date(),
    })
    .run();
  return id;
}

export function claimNextJob(now = new Date()): Job | null {
  return db.transaction(
    (tx) => {
      const next = tx
        .select()
        .from(jobs)
        .where(and(eq(jobs.status, "queued"), lte(jobs.runAfter, now)))
        .orderBy(asc(jobs.createdAt))
        .limit(1)
        .get();
      if (!next) return null;

      const claimed = { status: "running" as const, attempts: next.attempts + 1, startedAt: now, progress: null };
      tx.update(jobs)
        .set({ ...claimed, updatedAt: now })
        .where(eq(jobs.id, next.id))
        .run();
      return { ...next, ...claimed };
    },
    { behavior: "immediate" },
  );
}

export function completeJob(id: string): void {
  const now = new Date();
  db.update(jobs)
    .set({ status: "done", finishedAt: now, updatedAt: now, lastError: null, progress: null })
    .where(eq(jobs.id, id))
    .run();
}

export function retryDelaySec(attempts: number): number {
  return RETRY_BASE_DELAY_SEC * 2 ** Math.max(0, attempts - 1);
}

export function failJob(job: Job, error: string, isPermanent = false): FailJobResult {
  const now = new Date();
  const willRetry = !isPermanent && job.attempts < job.maxAttempts;
  db.update(jobs)
    .set({
      status: willRetry ? "queued" : "failed",
      lastError: error,
      runAfter: willRetry ? addSeconds(now, retryDelaySec(job.attempts)) : job.runAfter,
      finishedAt: willRetry ? null : now,
      progress: null,
      updatedAt: now,
    })
    .where(eq(jobs.id, job.id))
    .run();
  return { willRetry };
}

// Only one worker runs, so anything still marked running was cut off by a crash or restart
export function requeueInterruptedJobs(): number {
  const result = db
    .update(jobs)
    .set({ status: "queued", updatedAt: new Date() })
    .where(eq(jobs.status, "running"))
    .run();
  return result.changes;
}

export function listRecentJobs(limit = 20): Job[] {
  return db.select().from(jobs).orderBy(desc(jobs.createdAt)).limit(limit).all();
}

// Progress of the running job of a type for one record, such as the render of an edit
export function getRunningJobProgress(type: JobType, payloadKey: string, id: string): number | null {
  const job = db
    .select({ progress: jobs.progress })
    .from(jobs)
    .where(
      and(
        eq(jobs.type, type),
        eq(jobs.status, "running"),
        eq(sql`json_extract(${jobs.payload}, ${`$.${payloadKey}`})`, id),
      ),
    )
    .get();
  return job?.progress ?? null;
}
