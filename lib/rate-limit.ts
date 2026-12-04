export interface RateLimitRule {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  isAllowed: boolean;
  retryAfterSec: number;
}

interface Window {
  startedAt: number;
  count: number;
}

const MAX_TRACKED_KEYS = 10_000;

// Fixed-window counter kept in memory: the app is one local process, so no shared store is needed
export class RateLimiter {
  private readonly windows = new Map<string, Window>();

  check(key: string, rule: RateLimitRule, now = Date.now()): RateLimitResult {
    const current = this.windows.get(key);
    if (!current || now - current.startedAt >= rule.windowMs) {
      if (this.windows.size >= MAX_TRACKED_KEYS) this.prune(now, rule.windowMs);
      this.windows.set(key, { startedAt: now, count: 1 });
      return { isAllowed: true, retryAfterSec: 0 };
    }
    current.count += 1;
    if (current.count <= rule.limit) return { isAllowed: true, retryAfterSec: 0 };
    return { isAllowed: false, retryAfterSec: Math.max(1, Math.ceil((current.startedAt + rule.windowMs - now) / 1000)) };
  }

  private prune(now: number, windowMs: number): void {
    for (const [key, window] of this.windows) {
      if (now - window.startedAt >= windowMs) this.windows.delete(key);
    }
    // Still full (a flood of distinct addresses): start over rather than grow without bound
    if (this.windows.size >= MAX_TRACKED_KEYS) this.windows.clear();
  }
}
