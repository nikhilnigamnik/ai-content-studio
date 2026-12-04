import { describe, expect, it } from "vitest";

import type { Transcript } from "@/features/analysis/types";

import {
  buildAssDocument,
  chunkWords,
  escapeAssText,
  formatAssTime,
  mapWordsToTimeline,
} from "./captions";

const transcript: Transcript = {
  language: "en",
  segments: [
    {
      start: 10,
      end: 12,
      text: "welcome to the show",
      words: [
        { word: " welcome", start: 10, end: 10.4 },
        { word: " to", start: 10.4, end: 10.5 },
        { word: " the", start: 10.5, end: 10.7 },
        { word: " show", start: 10.7, end: 11.2 },
      ],
    },
    {
      start: 40,
      end: 41,
      text: "thank you",
      words: [
        { word: " thank", start: 40, end: 40.3 },
        { word: " you", start: 40.3, end: 40.6 },
      ],
    },
  ],
};

const clips = [
  { sourceStart: 40, duration: 1, outStart: 0, focusX: 0.5, reason: "" },
  { sourceStart: 10.4, duration: 1, outStart: 1, focusX: 0.5, reason: "" },
];

describe("mapWordsToTimeline", () => {
  it("keeps only words inside clips and moves them to output time", () => {
    const words = mapWordsToTimeline(clips, () => transcript);
    expect(words.map((word) => word.word)).toEqual(["thank", "you", "to", "the", "show"]);
    expect(words[2].start).toBeCloseTo(1);
    expect(words[4].start).toBeCloseTo(1.3);
    expect(words[4].end).toBeCloseTo(1.8);
  });

  it("reads each clip's words from its own video and skips clips without a transcript", () => {
    const other = { language: "en", segments: [{ start: 40, end: 41, text: "other", words: [{ word: " other", start: 40.1, end: 40.5 }] }] };
    const words = mapWordsToTimeline(
      [{ ...clips[0], assetId: "b" }, { ...clips[1], assetId: "silent" }],
      (clip) => (clip.assetId === "b" ? other : null),
    );
    expect(words.map((word) => word.word)).toEqual(["other"]);
  });
});

describe("chunkWords", () => {
  it("splits on size, gaps and sentence ends", () => {
    const chunks = chunkWords(
      [
        { word: "a", start: 0, end: 0.1 },
        { word: "b.", start: 0.1, end: 0.2 },
        { word: "c", start: 0.2, end: 0.3 },
        { word: "d", start: 2, end: 2.1 },
      ],
      3,
    );
    expect(chunks.map((chunk) => chunk.map((word) => word.word))).toEqual([["a", "b."], ["c"], ["d"]]);
  });
});

describe("formatAssTime", () => {
  it("formats centiseconds", () => {
    expect(formatAssTime(3725.456)).toBe("1:02:05.46");
    expect(formatAssTime(-1)).toBe("0:00:00.00");
  });
});

describe("escapeAssText", () => {
  it("removes override braces and newlines", () => {
    expect(escapeAssText("a{b}\nc\\d")).toBe("ab c\\\\d");
  });
});

describe("buildAssDocument", () => {
  it("writes a hook and one pop event per word", () => {
    const doc = buildAssDocument({
      width: 1080,
      height: 1920,
      style: "pop",
      words: mapWordsToTimeline(clips, () => transcript),
      hookText: "Last night",
      durationSec: 2,
    });
    expect(doc).toContain("PlayResY: 1920");
    expect(doc).toContain("Dialogue: 0,0:00:00.00,0:00:02.00,Hook");
    expect(doc.match(/,Pop,/g)).toHaveLength(5);
  });

  it("writes karaoke timing tags", () => {
    const doc = buildAssDocument({
      width: 1920,
      height: 1080,
      style: "karaoke",
      words: mapWordsToTimeline(clips, () => transcript),
      hookText: null,
      durationSec: 2,
    });
    expect(doc).toContain("{\\kf30}thank");
    expect(doc).not.toContain(",Hook,");
  });

  it("writes no caption events for style none", () => {
    const doc = buildAssDocument({
      width: 1080,
      height: 1920,
      style: "none",
      words: mapWordsToTimeline(clips, () => transcript),
      hookText: null,
      durationSec: 2,
    });
    expect(doc).not.toContain("Dialogue:");
  });
});
