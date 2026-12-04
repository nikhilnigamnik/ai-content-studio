import { describe, expect, it } from "vitest";

import { fitText } from "./google-ads-client";
import { fromMinorUnits, toMinorUnits } from "./meta-ads";

describe("Meta budget units", () => {
  it("converts to minor units except for zero-decimal currencies", () => {
    expect(toMinorUnits(500, "INR")).toBe(50000);
    expect(toMinorUnits(12.345, "USD")).toBe(1235);
    expect(toMinorUnits(3000, "JPY")).toBe(3000);
    expect(fromMinorUnits(50000, "INR")).toBe(500);
  });
});

describe("fitText", () => {
  it("drops lines over the limit and duplicates", () => {
    expect(fitText(["Short", "Short", "This one is far too long for a Google headline", "Two", "Three"], 30, 3, 15)).toEqual([
      { text: "Short" },
      { text: "Two" },
      { text: "Three" },
    ]);
  });
  it("fails when too few lines fit", () => {
    expect(() => fitText(["One"], 30, 3, 15)).toThrow(/at least 3/);
  });
});
