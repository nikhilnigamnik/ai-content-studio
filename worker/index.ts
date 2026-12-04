import { setTimeout as sleep } from "node:timers/promises";

import { INBOX_SCAN_INTERVAL_MS, JOB_POLL_INTERVAL_MS, SCHEDULER_CHECK_INTERVAL_MS } from "@/config/jobs";
import { PermanentJobError } from "@/features/jobs/errors";
import { runInJobContext } from "@/features/jobs/progress";
import { claimNextJob, completeJob, failJob, requeueInterruptedJobs } from "@/features/jobs/service";
import type { JobType } from "@/features/jobs/types";
import { enqueueDueRecurringJobs } from "@/features/maintenance/service";
import { scanInbox } from "@/features/media/service";
import { scanMusicLibrary } from "@/features/music/service";
import { getSettings } from "@/features/settings/service";
import { createLogger } from "@/lib/logger";

import { JOB_HANDLERS } from "./handlers";

const log = createLogger("worker");
let shouldStop = false;

async function scanLibraries(): Promise<void> {
  try {
    const [videos, tracks] = await Promise.all([scanInbox(), scanMusicLibrary()]);
    if (videos > 0) log.info(`Imported ${videos} new video(s) from the inbox`);
    if (tracks > 0) log.info(`Added ${tracks} music track(s)`);
  } catch (error) {
    log.error("Library scan failed", error);
  }
}

async function runNextJob(): Promise<boolean> {
  // A paused queue lets the current job finish and starts nothing new
  if (getSettings("queue").isPaused) return false;
  const job = claimNextJob();
  if (!job) return false;

  const handler = JOB_HANDLERS[job.type as JobType];
  if (!handler) {
    failJob(job, `No handler for job type ${job.type}`, true);
    return true;
  }

  const startedAt = Date.now();
  log.info(`Running ${job.type} (attempt ${job.attempts}/${job.maxAttempts})`, job.payload);
  try {
    await runInJobContext(job.id, () => handler.run(job.payload));
    completeJob(job.id);
    log.info(`Finished ${job.type} in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const { willRetry } = failJob(job, message, error instanceof PermanentJobError);
    log.error(`${job.type} failed${willRetry ? ", will retry" : ""}: ${message}`);
    if (!willRetry) handler.onFinalFailure(job.payload, message);
  }
  return true;
}

async function main(): Promise<void> {
  const requeued = requeueInterruptedJobs();
  if (requeued > 0) log.warn(`Requeued ${requeued} job(s) interrupted by the last shutdown`);
  log.info("Worker started");

  let lastScan = 0;
  let lastSchedulerCheck = 0;
  while (!shouldStop) {
    if (Date.now() - lastSchedulerCheck >= SCHEDULER_CHECK_INTERVAL_MS) {
      lastSchedulerCheck = Date.now();
      try {
        const enqueued = enqueueDueRecurringJobs();
        if (enqueued.length > 0) log.info(`Scheduled ${enqueued.join(", ")}`);
      } catch (error) {
        log.error("Scheduler check failed", error);
      }
    }
    if (Date.now() - lastScan >= INBOX_SCAN_INTERVAL_MS) {
      lastScan = Date.now();
      await scanLibraries();
    }
    // Jobs run one at a time on purpose: transcription and rendering each need most of 8 GB RAM
    const didWork = await runNextJob();
    if (!didWork) await sleep(JOB_POLL_INTERVAL_MS);
  }
  log.info("Worker stopped");
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    if (shouldStop) process.exit(1);
    shouldStop = true;
    log.info("Stopping after the current job (press Ctrl+C again to force)");
  });
}

main().catch((error) => {
  log.error("Worker crashed", error);
  process.exit(1);
});
