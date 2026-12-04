import { describe, expect, it } from "vitest";

import { EXPORT_FORMATS } from "@/config/export-formats";
import type { EditPlan } from "@/features/edit-plan/schema";

import { buildRenderArgs, type RenderCommandInput } from "./ffmpeg-command";

const plan: EditPlan = {
  title: "Test",
  summary: "",
  hookText: null,
  musicStartSec: 4,
  durationSec: 5,
  clips: [
    { sourceStart: 10, duration: 2, outStart: 0, focusX: 0.3, reason: "" },
    { sourceStart: 30, duration: 3, outStart: 2, focusX: 0.5, reason: "" },
  ],
};

function input(overrides: Partial<RenderCommandInput> = {}): RenderCommandInput {
  return {
    plan,
    clipInputs: plan.clips.map(() => ({ path: "/footage/event.mov", hasAudio: true })),
    musicPath: "/music/track.mp3",
    format: EXPORT_FORMATS.reels,
    transitions: ["cut", "cut"],
    crossfadeSec: 0.5,
    musicVolume: 1,
    originalAudioVolume: 0.2,
    lutFile: "grade.cube",
    assFile: "captions.ass",
    outputFile: "out.mp4",
    isPreview: false,
    ...overrides,
  };
}

function filterGraph(args: string[]): string {
  return args[args.indexOf("-filter_complex") + 1];
}

describe("buildRenderArgs", () => {
  it("seeks each clip as its own input and adds the music input", () => {
    const args = buildRenderArgs(input());
    const inputs = args.flatMap((arg, index) => (arg === "-i" ? [args[index + 1]] : []));
    expect(inputs).toEqual(["/footage/event.mov", "/footage/event.mov", "/music/track.mp3"]);
    expect(args.slice(5, 11)).toEqual(["-ss", "10", "-t", "2", "-i", "/footage/event.mov"]);
    expect(args.slice(2, 5)).toEqual(["-progress", "pipe:1", "-nostats"]);
    expect(args).toContain("h264_videotoolbox");
    expect(args.at(-1)).toBe("out.mp4");
  });

  it("crops to the target frame around the focus point and concatenates cuts", () => {
    const graph = filterGraph(buildRenderArgs(input()));
    expect(graph).toContain("crop=1080:1920:'max(0,min(iw-ow,iw*0.3-ow/2))'");
    expect(graph).toContain("[v0][v1]concat=n=2:v=1:a=0[vjoined]");
    expect(graph).toContain("[vjoined]lut3d=file=grade.cube,ass=captions.ass[vout]");
    expect(graph).toContain("amix=inputs=2");
  });

  it("chains xfade with offsets on the cut points and extends all but the last clip", () => {
    const args = buildRenderArgs(input({ transitions: ["cut", "crossfade"] }));
    expect(args.slice(5, 9)).toEqual(["-ss", "10", "-t", "2.5"]);
    expect(args.slice(11, 15)).toEqual(["-ss", "30", "-t", "3"]);
    expect(filterGraph(args)).toContain("[v0][v1]xfade=transition=fade:duration=0.5:offset=2[vjoined]");
  });

  it("mixes cuts and crossfades shot by shot, keeping each shot on its timeline slot", () => {
    const threeClips: EditPlan = {
      ...plan,
      durationSec: 7,
      clips: [...plan.clips, { sourceStart: 50, duration: 2, outStart: 5, focusX: 0.5, reason: "" }],
    };
    const args = buildRenderArgs(
      input({ plan: threeClips, transitions: ["cut", "cut", "crossfade"], clipInputs: threeClips.clips.map(() => ({ path: "/footage/event.mov", hasAudio: true })) }),
    );
    const graph = filterGraph(args);
    expect(graph).toContain("[v0][v1]concat=n=2:v=1:a=0[j1]");
    // Without one shared time base, xfade refuses a concat output as its first input
    expect(graph.match(/settb=AVTB\[v\d\]/g)).toHaveLength(3);
    // Clip 2 starts at 5s: 2s + 3.5s joined, minus the 0.5s fade
    expect(graph).toContain("[j1][v2]xfade=transition=fade:duration=0.5:offset=5[vjoined]");
    expect(args.slice(11, 15)).toEqual(["-ss", "30", "-t", "3.5"]);
  });

  it("drops audio when there is neither source audio nor music", () => {
    const args = buildRenderArgs(input({ clipInputs: plan.clips.map(() => ({ path: "/footage/event.mov", hasAudio: false })), musicPath: null }));
    expect(args).toContain("-an");
    expect(filterGraph(args)).not.toContain("[aout]");
  });

  it("skips the grade and captions when not provided", () => {
    const graph = filterGraph(buildRenderArgs(input({ lutFile: null, assFile: null })));
    expect(graph).toContain("[vjoined]null[vout]");
  });

  it("cuts between files and fills a silent clip with silence of its length", () => {
    const args = buildRenderArgs(
      input({
        clipInputs: [
          { path: "/footage/a.mov", hasAudio: false },
          { path: "/footage/b.mp4", hasAudio: true },
        ],
      }),
    );
    const inputs = args.flatMap((arg, index) => (arg === "-i" ? [args[index + 1]] : []));
    expect(inputs).toEqual(["/footage/a.mov", "/footage/b.mp4", "/music/track.mp3"]);
    const graph = filterGraph(args);
    expect(graph).toContain("anullsrc=r=48000:cl=stereo:d=2[a0]");
    expect(graph).not.toContain("[0:a]");
    expect(graph).toContain("[1:a]atrim=0:3");
    expect(graph).toContain("[a0][a1]concat=n=2:v=0:a=1");
  });

  it("refuses a clip without an input", () => {
    expect(() => buildRenderArgs(input({ clipInputs: [{ path: "/footage/a.mov", hasAudio: true }] }))).toThrow();
  });

  it("uses the preview bitrate for previews", () => {
    const args = buildRenderArgs(input({ isPreview: true }));
    expect(args[args.indexOf("-b:v") + 1]).toBe("4M");
  });
});
