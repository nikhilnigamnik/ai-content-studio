export const JOB_TYPES = ["ingest", "proxy", "analyze", "insights", "beats", "plan", "render"] as const;

export const JOB_POLL_INTERVAL_MS = 2000;
export const INBOX_SCAN_INTERVAL_MS = 15000;
export const DEFAULT_MAX_ATTEMPTS = 3;
export const RETRY_BASE_DELAY_SEC = 30;
