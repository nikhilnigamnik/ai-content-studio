import { setTimeout as sleep } from "node:timers/promises";

import { MEDIA_POLL_INTERVAL_MS, MEDIA_POLL_TIMEOUT_MS } from "@/config/platforms";

interface PollOptions {
  intervalMs?: number;
  timeoutMs?: number;
}

// Calls check until it returns a value; check throws to stop early on a platform error
export async function pollUntil<T>(label: string, check: () => Promise<T | null>, options: PollOptions = {}): Promise<T> {
  const deadline = Date.now() + (options.timeoutMs ?? MEDIA_POLL_TIMEOUT_MS);
  while (Date.now() < deadline) {
    const result = await check();
    if (result !== null) return result;
    await sleep(options.intervalMs ?? MEDIA_POLL_INTERVAL_MS);
  }
  throw new Error(`${label} was still processing after ${Math.round((options.timeoutMs ?? MEDIA_POLL_TIMEOUT_MS) / 60_000)} minutes`);
}
