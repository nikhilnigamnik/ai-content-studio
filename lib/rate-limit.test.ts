import { describe, expect, it } from "vitest";

import { RateLimiter } from "./rate-limit";

const rule = { limit: 2, windowMs: 60_000 };

describe("RateLimiter", () => {
  it("allows up to the limit in a window, then asks the client to wait", () => {
    const limiter = new RateLimiter();
    expect(limiter.check("a", rule, 0).isAllowed).toBe(true);
    expect(limiter.check("a", rule, 1000).isAllowed).toBe(true);
    expect(limiter.check("a", rule, 2000)).toEqual({ isAllowed: false, retryAfterSec: 58 });
  });

  it("counts each key separately and resets after the window", () => {
    const limiter = new RateLimiter();
    limiter.check("a", rule, 0);
    limiter.check("a", rule, 0);
    expect(limiter.check("b", rule, 0).isAllowed).toBe(true);
    expect(limiter.check("a", rule, 60_000).isAllowed).toBe(true);
  });
});
