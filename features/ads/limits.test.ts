import { describe, expect, it } from "vitest";

import { assertTotalBudget, campaignDays, capDailyBudget, normaliseShares, validAdSetShares } from "./limits";

const limits = { currency: "INR", maxDailyBudget: 1000, maxCampaignBudget: 10000, alertAtPercent: 80, isAutoOptimiseEnabled: false };

describe("capDailyBudget", () => {
  it("never exceeds the daily cap", () => {
    expect(capDailyBudget(5000, 10000, 2, limits)).toBe(1000);
  });
  it("never exceeds the even share of the total", () => {
    expect(capDailyBudget(900, 3000, 10, limits)).toBe(300);
  });
  it("keeps a lower proposal", () => {
    expect(capDailyBudget(250, 10000, 10, limits)).toBe(250);
  });
});

describe("assertTotalBudget", () => {
  it("rejects a total above the campaign cap", () => {
    expect(() => assertTotalBudget(20000, limits)).toThrow(/cap/);
  });
});

describe("campaignDays", () => {
  it("counts calendar days with a minimum of one", () => {
    expect(campaignDays("2026-12-10", "2026-12-17")).toBe(7);
    expect(campaignDays("2026-12-10", "2026-12-10")).toBe(1);
  });
});

describe("normaliseShares", () => {
  it("makes shares add up to one", () => {
    expect(normaliseShares([2, 2]).reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(normaliseShares([0, 0])).toEqual([0.5, 0.5]);
  });
});

describe("validAdSetShares", () => {
  it("normalises a split and keeps paused ad sets at zero", () => {
    expect(validAdSetShares([3, 1, 0], 3)).toEqual([0.75, 0.25, 0]);
  });
  it("rejects a split that pauses everything or has the wrong length", () => {
    expect(validAdSetShares([0, 0], 2)).toBeNull();
    expect(validAdSetShares([0.5, 0.5], 3)).toBeNull();
    expect(validAdSetShares([1], 1)).toBeNull();
    expect(validAdSetShares(null, 2)).toBeNull();
  });
});
