import { describe, expect, it } from "vitest";

import { claudeCostUsd, fluxCostUsd } from "./cost";

describe("claudeCostUsd", () => {
  it("prices each token type", () => {
    const cost = claudeCostUsd("claude-sonnet-5-5", { inputTokens: 1_000_000, outputTokens: 100_000, cacheReadTokens: 0, cacheWriteTokens: 0 });
    expect(cost).toBeCloseTo(3);
  });

  it("prices an unknown model at the highest listed rate", () => {
    const usage = { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
    expect(claudeCostUsd("claude-something-new", usage)).toBeCloseTo(4);
  });
});

describe("fluxCostUsd", () => {
  it("charges the first megapixel and each extra one", () => {
    expect(fluxCostUsd(1, 0)).toBeCloseTo(0.015);
    expect(fluxCostUsd(2.1, 0.25)).toBeCloseTo(0.015 + 2 * 0.002 + 0.002);
  });
});
