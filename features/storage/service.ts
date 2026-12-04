import fs from "node:fs/promises";

import { inArray } from "drizzle-orm";

import { DATA_PATHS } from "@/config/paths";
import { LOW_DISK_WARNING_BYTES, MIN_FREE_DISK_BYTES } from "@/config/storage";
import { db } from "@/lib/db";
import { jobs } from "@/lib/db-schema";
import { directorySize, freeDiskBytes } from "@/lib/files";
import { formatBytes } from "@/lib/format";

export interface StorageReport {
  dataDir: string;
  freeBytes: number;
  isLow: boolean;
  usage: { label: string; bytes: number }[];
}

const USAGE_DIRS = [
  { label: "Proxies", dir: DATA_PATHS.proxies },
  { label: "Analysis audio", dir: DATA_PATHS.audio },
  { label: "Keyframes", dir: DATA_PATHS.keyframes },
  { label: "Renders", dir: DATA_PATHS.renders },
  { label: "Cache", dir: DATA_PATHS.work },
  { label: "Uploaded videos", dir: DATA_PATHS.uploaded },
  { label: "Unfinished uploads", dir: DATA_PATHS.uploads },
];

export async function getStorageReport(): Promise<StorageReport> {
  const [freeBytes, ...sizes] = await Promise.all([
    freeDiskBytes(DATA_PATHS.root),
    ...USAGE_DIRS.map(({ dir }) => directorySize(dir)),
  ]);
  return {
    dataDir: DATA_PATHS.root,
    freeBytes,
    isLow: freeBytes < LOW_DISK_WARNING_BYTES,
    usage: USAGE_DIRS.map(({ label }, index) => ({ label, bytes: sizes[index] })),
  };
}

// Thrown as a normal (retryable) error: freeing space and waiting is enough to recover
export async function assertDiskSpace(): Promise<void> {
  const freeBytes = await freeDiskBytes(DATA_PATHS.root);
  if (freeBytes >= MIN_FREE_DISK_BYTES) return;
  throw new Error(
    `Only ${formatBytes(freeBytes)} free on the data disk (need ${formatBytes(MIN_FREE_DISK_BYTES)}). ` +
      "Clear the cache, delete old videos or edits, or move STUDIO_DATA_DIR to the external drive.",
  );
}

function hasActiveJobs(): boolean {
  const active = db
    .select({ id: jobs.id })
    .from(jobs)
    .where(inArray(jobs.status, ["queued", "running"]))
    .limit(1)
    .all();
  return active.length > 0;
}

// The work folder only holds files that are rebuilt on demand (frames, captions, scratch audio)
export async function clearCache(): Promise<number> {
  if (hasActiveJobs()) throw new Error("Jobs are still running. Clear the cache when the queue is empty.");
  const freed = await directorySize(DATA_PATHS.work);
  await fs.rm(DATA_PATHS.work, { recursive: true, force: true });
  await fs.mkdir(DATA_PATHS.work, { recursive: true });
  return freed;
}
