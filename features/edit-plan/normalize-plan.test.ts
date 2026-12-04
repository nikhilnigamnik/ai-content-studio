import { describe, expect, it } from "vitest";

import { buildCutGrid, normalizePlan, snapToGrid, type NormalizePlanInput } from "./normalize-plan";
import type { EditPlanDraft } from "./schema";

const cutPreset = {
  minShotSec: 0.5,
  maxShotSec: 3,
  beatsPerCut: 1,
  transition: "cut" as const,
  crossfadeSec: 0,
  lutFile: "event-clean.cube",
  captionStyle: "clean" as const,
};

function draft(segments: EditPlanDraft["segments"], musicStartSec = 0): EditPlanDraft {
  return { title: "Test", summary: "Test edit", hookText: "  Big night  ", musicStartSec, segments };
}

function segment(sourceStart: number, sourceEnd: number, focusX = 0.5) {
  return { sourceStart, sourceEnd, focusX, reason: "test" };
}

function input(overrides: Partial<NormalizePlanInput>): NormalizePlanInput {
  return {
    draft: draft([segment(10, 12)]),
    sources: [{ durationSec: 120 }],
    preset: cutPreset,
    maxDurationSec: 60,
    musicBeats: null,
    musicDurationSec: null,
    ...overrides,
  };
}

describe("buildCutGrid", () => {
  it("shifts beats by the music start and keeps every nth beat", () => {
    expect(buildCutGrid([0.5, 1, 1.5, 2, 2.5, 3], 0.75, 2)).toEqual([0.25, 1.25, 2.25]);
  });

  it("returns an empty grid without beats", () => {
    expect(buildCutGrid(null, 0, 1)).toEqual([]);
  });
});

describe("snapToGrid", () => {
  it("picks the nearest beat inside the window", () => {
    expect(snapToGrid([1, 2, 3], 2.4, 1.5, 3.5)).toBe(2);
  });

  it("returns null when no beat is inside the window", () => {
    expect(snapToGrid([1, 5], 3, 2, 4)).toBeNull();
  });
});

describe("normalizePlan", () => {
  it("snaps cut points to the beat grid", () => {
    const plan = normalizePlan(
      input({
        draft: draft([segment(10, 11.2), segment(30, 31.9), segment(50, 52)]),
        musicBeats: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5],
        musicDurationSec: 60,
      }),
    );
    expect(plan.clips.map((clip) => clip.outStart)).toEqual([0, 1, 3]);
    expect(plan.clips.map((clip) => clip.duration)).toEqual([1, 2, 2]);
    expect(plan.durationSec).toBe(5);
    expect(plan.hookText).toBe("Big night");
  });

  it("does not stretch a shot onto a beat past where the next shot starts", () => {
    const plan = normalizePlan(
      input({
        draft: draft([segment(0, 1.4), segment(1.4, 3.4)]),
        preset: { ...cutPreset, minShotSec: 1.2, maxShotSec: 5 },
        musicBeats: [2, 4, 6],
        musicDurationSec: 60,
      }),
    );
    expect(plan.clips[0].duration).toBe(1.4);
    expect(plan.clips[0].sourceStart + plan.clips[0].duration).toBeLessThanOrEqual(1.4);
  });

  it("still snaps when the next shot comes from elsewhere in the source", () => {
    const plan = normalizePlan(
      input({
        draft: draft([segment(10, 11.4), segment(2, 4)]),
        preset: { ...cutPreset, minShotSec: 1.2, maxShotSec: 5 },
        musicBeats: [2, 4, 6],
        musicDurationSec: 60,
      }),
    );
    expect(plan.clips[0].duration).toBe(2);
  });

  it("does not stretch into footage used by any later shot, not just the next one", () => {
    const plan = normalizePlan(
      input({
        draft: draft([segment(2.9, 4.5), segment(10, 12), segment(4.8, 6.8)]),
        preset: { ...cutPreset, minShotSec: 1.2, maxShotSec: 5 },
        musicBeats: [2, 2.4, 4, 6],
        musicDurationSec: 60,
      }),
    );
    expect(plan.clips[0].sourceStart + plan.clips[0].duration).toBeLessThanOrEqual(4.8);
  });

  it("clamps shots to the preset min and max length", () => {
    const plan = normalizePlan(input({ draft: draft([segment(0, 0.3), segment(10, 20)]) }));
    expect(plan.clips.map((clip) => clip.duration)).toEqual([0.5, 3]);
  });

  it("keeps segments inside the source and pulls the start back if needed", () => {
    const plan = normalizePlan(input({ draft: draft([segment(119, 125)]), sources: [{ durationSec: 120 }] }));
    expect(plan.clips[0].sourceStart + plan.clips[0].duration).toBeLessThanOrEqual(120);
    expect(plan.clips[0].duration).toBeGreaterThanOrEqual(0.5);
  });

  it("reserves crossfade footage after each clip", () => {
    const plan = normalizePlan(
      input({
        draft: draft([segment(117.5, 120)]),
        sources: [{ durationSec: 120 }],
        preset: { ...cutPreset, transition: "crossfade", crossfadeSec: 0.5 },
      }),
    );
    const clip = plan.clips[0];
    expect(clip.sourceStart + clip.duration + 0.5).toBeLessThanOrEqual(120);
  });

  it("stops adding clips at the format's maximum duration", () => {
    const segments = Array.from({ length: 20 }, (_, index) => segment(index * 5, index * 5 + 3));
    const plan = normalizePlan(input({ draft: draft(segments), maxDurationSec: 10 }));
    expect(plan.durationSec).toBeLessThanOrEqual(10);
  });

  it("clamps focus and music start", () => {
    const plan = normalizePlan(
      input({ draft: draft([segment(1, 2, 7)], 500), musicBeats: [1], musicDurationSec: 100 }),
    );
    expect(plan.clips[0].focusX).toBe(1);
    expect(plan.musicStartSec).toBe(95);
  });

  it("throws when nothing usable is left", () => {
    expect(() => normalizePlan(input({ draft: draft([segment(200, 210)]) }))).toThrow(
      "no usable segments",
    );
  });
});

describe("normalizePlan look", () => {
  it("keeps per-shot transitions, makes the first shot a cut and reserves crossfade footage", () => {
    const plan = normalizePlan(
      input({
        draft: draft([
          { ...segment(10, 12), transitionIn: "crossfade" },
          { ...segment(20, 22), transitionIn: "crossfade" },
          { ...segment(30, 32), transitionIn: "cut" },
        ]),
      }),
    );
    expect(plan.clips.map((clip) => clip.transition)).toEqual(["cut", "crossfade", "cut"]);
  });

  it("uses the chosen grade only when the LUT exists, and none means no grade", () => {
    const chosen = normalizePlan(input({ draft: { ...draft([segment(10, 12)]), grade: "club-neon.cube" }, gradeOptions: ["club-neon.cube"] }));
    const missing = normalizePlan(input({ draft: { ...draft([segment(10, 12)]), grade: "made-up.cube" }, gradeOptions: ["club-neon.cube"] }));
    const none = normalizePlan(input({ draft: { ...draft([segment(10, 12)]), grade: "none" }, gradeOptions: [] }));
    expect(chosen.gradeLut).toBe("club-neon.cube");
    expect(missing.gradeLut).toBe("event-clean.cube");
    expect(none.gradeLut).toBeNull();
  });

  it("falls back to the preset caption style", () => {
    expect(normalizePlan(input({})).captionStyle).toBe("clean");
    expect(normalizePlan(input({ draft: { ...draft([segment(10, 12)]), captionStyle: "karaoke" } })).captionStyle).toBe("karaoke");
  });
});

describe("normalizePlan with several source clips", () => {
  const sources = [
    { assetId: "a", durationSec: 8 },
    { assetId: "b", durationSec: 20 },
  ];

  it("tags each clip with its source and clamps to that source's length", () => {
    const plan = normalizePlan(
      input({
        sources,
        draft: draft([
          { ...segment(6, 9), sourceIndex: 0 },
          { ...segment(15, 17), sourceIndex: 1 },
        ]),
      }),
    );
    expect(plan.clips.map((clip) => clip.assetId)).toEqual(["a", "b"]);
    expect(plan.clips[0].sourceStart + plan.clips[0].duration).toBeLessThanOrEqual(8);
    expect(plan.clips[1].sourceStart).toBe(15);
  });

  it("drops shots that name a source that does not exist", () => {
    const plan = normalizePlan(
      input({
        sources,
        draft: draft([
          { ...segment(1, 2), sourceIndex: 5 },
          { ...segment(1, 2), sourceIndex: 1.5 },
          { ...segment(1, 2), sourceIndex: 1 },
        ]),
      }),
    );
    expect(plan.clips).toHaveLength(1);
    expect(plan.clips[0].assetId).toBe("b");
  });

  it("only limits a shot's length by later shots from the same clip", () => {
    const plan = normalizePlan(
      input({
        sources,
        draft: draft([
          { ...segment(2, 5), sourceIndex: 0 },
          { ...segment(3, 4), sourceIndex: 1 },
        ]),
      }),
    );
    // Shot 2 starts at 3s in a different clip, so shot 1 keeps its full 3 seconds
    expect(plan.clips[0].duration).toBe(3);
  });
});
