import { describe, expect, it } from "vitest";

import { fluxOutputSize, toOperation } from "./editor";

describe("fluxOutputSize", () => {
  it("fits large images inside 1920 keeping the aspect ratio in multiples of 16", () => {
    expect(fluxOutputSize(4032, 3024)).toEqual({ width: 1920, height: 1440 });
  });
  it("keeps small images and never goes under the minimum", () => {
    expect(fluxOutputSize(800, 100)).toEqual({ width: 800, height: 256 });
  });
});

describe("toOperation", () => {
  const base = { prompt: null, color: null, strength: null, brightness: null, contrast: null, saturation: null, explanation: "x" };
  it("clamps adjustments", () => {
    expect(toOperation({ ...base, operation: "adjust", brightness: 2, contrast: 0.1, saturation: 9 })).toEqual({ type: "adjust", brightness: 0.5, contrast: 0.5, saturation: 3 });
  });
  it("falls back to white for a bad colour", () => {
    expect(toOperation({ ...base, operation: "backgroundColor", color: "red" })).toEqual({ type: "backgroundColor", color: "#ffffff" });
  });
});
