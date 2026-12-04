import fs from "node:fs/promises";
import path from "node:path";

import { format } from "date-fns";

import { BACKUPS_TO_KEEP, RECURRING_JOBS } from "@/config/jobs";
import { STALE_UPLOAD_MS } from "@/config/media";
import { DATA_PATHS } from "@/config/paths";
import { refreshThreadsTokenIfDue } from "@/features/connections/threads";
import { enqueueJob } from "@/features/jobs/service";
import { removeStaleUploads } from "@/features/media/uploads";
import type { JobType } from "@/features/jobs/types";
import { getSettings, saveSettings } from "@/features/settings/service";
import { listCampaigns } from "@/features/ads/service";
import { listPosts } from "@/features/publishing/service";
import { db } from "@/lib/db";
import { createLogger } from "@/lib/logger";

const log = createLogger("maintenance");

// SQLite's online backup copies a consistent snapshot while the app keeps running
export async function backupDatabase(): Promise<string> {
  await fs.mkdir(DATA_PATHS.backups, { recursive: true });
  const target = path.join(DATA_PATHS.backups, `studio-${format(new Date(), "yyyy-MM-dd-HHmm")}.db`);
  await db.$client.backup(target);
  const backups = (await fs.readdir(DATA_PATHS.backups)).filter((name) => name.startsWith("studio-") && name.endsWith(".db")).sort();
  await Promise.all(backups.slice(0, Math.max(0, backups.length - BACKUPS_TO_KEEP)).map((name) => fs.rm(path.join(DATA_PATHS.backups, name), { force: true })));
  return target;
}

export async function handleMaintenance(): Promise<void> {
  const backup = await backupDatabase();
  log.info(`Database backed up to ${backup}`);
  const staleUploads = await removeStaleUploads(STALE_UPLOAD_MS);
  if (staleUploads > 0) log.info(`Removed ${staleUploads} unfinished upload file(s) older than a week`);
  try {
    if (await refreshThreadsTokenIfDue()) log.info("Refreshed the Threads token");
  } catch (error) {
    log.warn(`Threads token refresh failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const RECURRING_CONDITIONS: Record<keyof typeof RECURRING_JOBS, () => boolean> = {
  statsRefresh: () => listPosts(["published"]).length > 0,
  adSync: () => listCampaigns(["active", "paused"]).length > 0,
  maintenance: () => true,
};

// Enqueues each recurring job when its interval has passed; the job itself runs in the normal queue
export function enqueueDueRecurringJobs(now = Date.now()): JobType[] {
  const lastRuns = getSettings("scheduler");
  const enqueued: JobType[] = [];
  for (const [type, intervalMs] of Object.entries(RECURRING_JOBS) as [keyof typeof RECURRING_JOBS, number][]) {
    const last = lastRuns[type] ? new Date(lastRuns[type]).getTime() : 0;
    if (now - last < intervalMs || !RECURRING_CONDITIONS[type]()) continue;
    enqueueJob(type, {});
    lastRuns[type] = new Date(now).toISOString();
    enqueued.push(type);
  }
  if (enqueued.length > 0) saveSettings("scheduler", lastRuns);
  return enqueued;
}
