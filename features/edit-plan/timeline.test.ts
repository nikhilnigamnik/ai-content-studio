import { describe, expect, it } from "vitest";

import type { EditPlan } from "./schema";
import { rebuildTimeline, type ManualClip } from "./timeline";

const plan: EditPlan = {
  title: "Night",
  summary: "",
  hookText: "Old hook",
  musicStartSec: 8,
  durationSec: 4,
  clips: [
    { sourceStart: 0, duration: 2, outStart: 0, focusX: 0.5, reason: "a" },
    { sourceStart: 10, duration: 2, outStart: 2, focusX: 0.5, reason: "b" },
  ],
};

function clip(sourceStart: number, duration: number, focusX = 0.5): ManualClip {
  return { sourceStart, duration, focusX, reason: "", transition: "cut" };
}

function rebuild(clips: ManualClip[], overrides: { tailSec?: number; maxDurationSec?: number } = {}) {
  return rebuildTimeline({
    plan,
    clips,
    hookText: "  New hook ",
    look: { gradeLut: null, captionStyle: "clean" },
    sourceDurationOf: () => 30,
    tailSec: overrides.tailSec ?? 0,
    maxDurationSec: overrides.maxDurationSec ?? 60,
  });
}

describe("rebuildTimeline", () => {
  it("lays reordered shots end to end and keeps plan metadata", () => {
    const result = rebuild([clip(10, 3), clip(0, 1.5)]);
    expect(result.clips.map((item) => item.outStart)).toEqual([0, 3]);
    expect(result.durationSec).toBe(4.5);
    expect(result.musicStartSec).toBe(8);
    expect(result.hookText).toBe("New hook");
  });

  it("keeps shots inside the source, leaving room for crossfade tails", () => {
    const result = rebuild([clip(29, 3)], { tailSec: 0.5 });
    expect(result.clips[0].sourceStart + result.clips[0].duration + 0.5).toBeLessThanOrEqual(30);
  });

  it("enforces a minimum shot length, clamps focus and caps total length", () => {
    const result = rebuild([clip(-5, 0.01, 4), clip(5, 10), clip(20, 5)], { maxDurationSec: 8 });
    expect(result.clips[0]).toMatchObject({ sourceStart: 0, duration: 0.2, focusX: 1 });
    expect(result.durationSec).toBeLessThanOrEqual(8);
  });

  it("clears an empty hook", () => {
    const result = rebuildTimeline({
      plan,
      clips: [clip(0, 1)],
      hookText: "   ",
      look: { gradeLut: null, captionStyle: "clean" },
      sourceDurationOf: () => 30,
      tailSec: 0,
      maxDurationSec: 60,
    });
    expect(result.hookText).toBeNull();
  });

  it("keeps each shot's video and clamps it to that video's length", () => {
    const lengths: Record<string, number> = { short: 5, long: 30 };
    const result = rebuildTimeline({
      plan,
      clips: [{ ...clip(4, 3), assetId: "short" }, { ...clip(20, 3), assetId: "long" }],
      hookText: null,
      look: { gradeLut: null, captionStyle: "clean" },
      sourceDurationOf: (item) => lengths[item.assetId ?? ""] ?? 0,
      tailSec: 0,
      maxDurationSec: 60,
    });
    expect(result.clips.map((item) => item.assetId)).toEqual(["short", "long"]);
    expect(result.clips[0].sourceStart).toBe(2);
    expect(result.clips[1].sourceStart).toBe(20);
  });

  it("rejects an edit with no shots", () => {
    expect(() => rebuild([])).toThrow("at least one shot");
  });
});
