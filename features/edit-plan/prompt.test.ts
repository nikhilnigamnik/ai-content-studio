import { describe, expect, it } from "vitest";

import type { AssetAnalysis } from "@/features/analysis/types";

import { selectKeyframes } from "./prompt";

function analysis(keyframeCount: number): AssetAnalysis {
  return {
    transcript: { language: null, segments: [] },
    scenes: [{ start: 0, end: keyframeCount }],
    keyframes: Array.from({ length: keyframeCount }, (_, index) => ({ time: index, sceneIndex: 0, path: `${index}.jpg` })),
  };
}

describe("selectKeyframes", () => {
  it("shares the budget evenly and spreads picks through each clip", () => {
    const picked = selectKeyframes([{ analysis: analysis(24) }, { analysis: analysis(2) }], 8);
    expect(picked[0].map((keyframe) => keyframe.time)).toEqual([3, 9, 15, 21]);
    expect(picked[1]).toHaveLength(2);
  });

  it("keeps one keyframe from evenly spread clips when clips outnumber the budget", () => {
    const sources = Array.from({ length: 10 }, () => ({ analysis: analysis(5) }));
    const picked = selectKeyframes(sources, 4);
    expect(picked.flat()).toHaveLength(4);
    expect(picked.map((list) => list.length)).toEqual([1, 0, 1, 0, 0, 1, 0, 1, 0, 0]);
  });
});
