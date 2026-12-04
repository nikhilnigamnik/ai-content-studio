import { describe, expect, it } from "vitest";

import { nextResetAt, pickNumber, safeLimit, tierLimit, type NumberCapacity } from "./limits";

function capacity(phoneNumberId: string, remaining: number | null, resetsAt: Date | null = null): NumberCapacity {
  return { phoneNumberId, remaining, sentInWindow: 0, limit: remaining, resetsAt };
}

describe("tierLimit", () => {
  it("reads Meta's tier names", () => {
    expect(tierLimit("TIER_250")).toBe(250);
    expect(tierLimit("TIER_2K")).toBe(2000);
    expect(tierLimit("TIER_100K")).toBe(100000);
    expect(tierLimit("TIER_UNLIMITED")).toBeNull();
  });

  it("assumes the starting tier when unknown", () => {
    expect(tierLimit(null)).toBe(250);
    expect(tierLimit("SOMETHING_NEW")).toBe(250);
  });

  it("keeps a safety margin", () => {
    expect(safeLimit(1000)).toBe(900);
    expect(safeLimit(null)).toBeNull();
  });
});

describe("pickNumber", () => {
  it("rotates and skips numbers that are full", () => {
    const numbers = [capacity("a", 0), capacity("b", 5), capacity("c", null)];
    expect(pickNumber(numbers, 0)?.phoneNumberId).toBe("b");
    expect(pickNumber(numbers, 2)?.phoneNumberId).toBe("c");
    expect(pickNumber([capacity("a", 0)], 0)).toBeNull();
  });
});

describe("nextResetAt", () => {
  it("returns the earliest reset", () => {
    const now = new Date("2026-12-04T10:00:00Z");
    const early = new Date("2026-12-04T12:00:00Z");
    const late = new Date("2026-12-04T18:00:00Z");
    expect(nextResetAt([capacity("a", 0, late), capacity("b", 0, early)], now)).toEqual(early);
  });
});
