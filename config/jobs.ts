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
  "packStep",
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

export const JOB_LABELS: Record<(typeof JOB_TYPES)[number], string> = {
  ingest: "Read file details",
  proxy: "Make preview copy",
  analyze: "Analyse footage",
  insights: "Claude content insights",
  beats: "Detect beats",
  plan: "Claude edit plan",
  render: "Render video",
  publish: "Publish post",
  thumbnails: "Make thumbnails",
  packStep: "Prepare event posts",
  imageEdit: "Edit image",
  imageInsights: "Claude image insights",
  adPlan: "Claude ad plan",
  adCreate: "Create ad campaign",
  adSync: "Sync ad stats",
  waSync: "Sync WhatsApp templates",
  waSend: "Send WhatsApp messages",
  statsRefresh: "Refresh post stats",
  performanceReport: "Performance report",
  maintenance: "Daily maintenance",
};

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
