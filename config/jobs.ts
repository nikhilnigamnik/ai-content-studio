export const JOB_TYPES = [
  "ingest",
  "proxy",
  "analyze",
  "insights",
  "beats",
  "plan",
  "render",
  "publish",
  "thumbnails",
  "imageEdit",
  "imageInsights",
  "adPlan",
  "adCreate",
  "adSync",
  "waSync",
  "waSend",
  "statsRefresh",
  "performanceReport",
  "maintenance",
] as const;

export const JOB_POLL_INTERVAL_MS = 2000;
export const INBOX_SCAN_INTERVAL_MS = 15000;
export const DEFAULT_MAX_ATTEMPTS = 3;
export const RETRY_BASE_DELAY_SEC = 30;

// Recurring work the worker enqueues on its own
export const RECURRING_JOBS = {
  statsRefresh: 6 * 60 * 60_000,
  adSync: 3 * 60 * 60_000,
  maintenance: 24 * 60 * 60_000,
} as const;
export const SCHEDULER_CHECK_INTERVAL_MS = 60_000;
export const BACKUPS_TO_KEEP = 14;
