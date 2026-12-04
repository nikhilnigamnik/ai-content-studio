import { AsyncLocalStorage } from "node:async_hooks";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { jobs } from "@/lib/db-schema";

const MIN_WRITE_INTERVAL_MS = 1000;
const MIN_WRITE_STEP = 0.01;
const MICROSECONDS_PER_SECOND = 1_000_000;

interface JobContext {
  jobId: string;
  lastWrittenAt: number;
  lastWritten: number;
}

const jobContext = new AsyncLocalStorage<JobContext>();

// Lets code deep inside a handler report progress without passing the job id through every call
export function runInJobContext<T>(jobId: string, run: () => Promise<T>): Promise<T> {
  return jobContext.run({ jobId, lastWrittenAt: 0, lastWritten: 0 }, run);
}

export function reportJobProgress(fraction: number): void {
  const context = jobContext.getStore();
  if (!context) return;
  const value = Math.min(1, Math.max(0, fraction));
  const now = Date.now();
  const isDue = now - context.lastWrittenAt >= MIN_WRITE_INTERVAL_MS && Math.abs(value - context.lastWritten) >= MIN_WRITE_STEP;
  if (!isDue) return;
  context.lastWrittenAt = now;
  context.lastWritten = value;
  db.update(jobs).set({ progress: value }).where(eq(jobs.id, context.jobId)).run();
}

// ffmpeg -progress prints key=value lines; out_time_us is the output position in microseconds
export function parseFfmpegProgressSec(line: string): number | null {
  const match = /^out_time_us=(\d+)$/.exec(line.trim());
  if (!match) return null;
  return Number(match[1]) / MICROSECONDS_PER_SECOND;
}

export function ffmpegProgressReporter(totalSec: number): (line: string) => void {
  return (line) => {
    const seconds = parseFfmpegProgressSec(line);
    if (seconds === null || totalSec <= 0) return;
    reportJobProgress(seconds / totalSec);
  };
}
