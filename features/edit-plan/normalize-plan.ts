import type { StylePreset } from "@/config/presets";

import { crossfadeSecFor, pickCaptionStyle, pickGrade } from "./look";

import type { EditPlan, EditPlanDraft, ResolvedClip } from "./schema";

const MIN_USABLE_SEGMENT_SEC = 0.2;
const MUSIC_START_TAIL_SEC = 5;

export interface NormalizeSource {
  // Set for event edits, so each clip remembers which video it comes from
  assetId?: string;
  durationSec: number;
}

export interface NormalizePlanInput {
  draft: EditPlanDraft;
  // Indexed by each segment's sourceIndex; single-video edits pass one source
  sources: NormalizeSource[];
  preset: Pick<
    StylePreset,
    "minShotSec" | "maxShotSec" | "beatsPerCut" | "transition" | "crossfadeSec" | "lutFile" | "captionStyle"
  >;
  // LUT files that exist; a grade outside this list falls back to the preset's
  gradeOptions?: string[];
  maxDurationSec: number;
  musicBeats: number[] | null;
  musicDurationSec: number | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function buildCutGrid(
  musicBeats: number[] | null,
  musicStartSec: number,
  beatsPerCut: number,
): number[] {
  if (!musicBeats?.length) return [];
  const step = Math.max(1, Math.round(beatsPerCut));
  return musicBeats
    .map((beat) => beat - musicStartSec)
    .filter((beat) => beat > 0)
    .filter((_, index) => index % step === 0);
}

export function snapToGrid(
  grid: number[],
  target: number,
  earliest: number,
  latest: number,
): number | null {
  let best: number | null = null;
  for (const beat of grid) {
    if (beat < earliest || beat > latest) continue;
    if (best === null || Math.abs(beat - target) < Math.abs(best - target)) best = beat;
  }
  return best;
}

function sourceIndexOf(segment: EditPlanDraft["segments"][number]): number {
  return segment.sourceIndex ?? 0;
}

export function roomBeforeOtherShots(
  segments: EditPlanDraft["segments"],
  index: number,
  start: number,
  tailSec: number,
): number {
  let nearestStart = Number.POSITIVE_INFINITY;
  const source = sourceIndexOf(segments[index]);
  segments.forEach((other, otherIndex) => {
    if (otherIndex === index || sourceIndexOf(other) !== source) return;
    const otherStart = Math.min(other.sourceStart, other.sourceEnd);
    if (otherStart > start) nearestStart = Math.min(nearestStart, otherStart);
  });
  return nearestStart - start - tailSec;
}

export function normalizePlan(input: NormalizePlanInput): EditPlan {
  const { draft, preset, maxDurationSec } = input;

  const musicStartSec =
    input.musicDurationSec === null
      ? 0
      : clamp(draft.musicStartSec, 0, Math.max(0, input.musicDurationSec - MUSIC_START_TAIL_SEC));

  const grid = buildCutGrid(input.musicBeats, musicStartSec, preset.beatsPerCut);
  // With crossfades each clip (except the last) carries extra footage that the
  // next clip fades over, so the transition starts exactly on the cut point
  const transitionOf = (segment: EditPlanDraft["segments"][number]) => segment.transitionIn ?? preset.transition;
  const tailSec = draft.segments.some((segment) => transitionOf(segment) === "crossfade") ? crossfadeSecFor(preset) : 0;

  const clips: ResolvedClip[] = [];
  let cursor = 0;

  draft.segments.forEach((segment, index) => {
    if (cursor >= maxDurationSec - MIN_USABLE_SEGMENT_SEC) return;
    const source = input.sources[sourceIndexOf(segment)];
    if (!source) return;
    const sourceDurationSec = source.durationSec;

    let start = clamp(Math.min(segment.sourceStart, segment.sourceEnd), 0, sourceDurationSec);
    const end = clamp(Math.max(segment.sourceStart, segment.sourceEnd), 0, sourceDurationSec);
    if (end - start < MIN_USABLE_SEGMENT_SEC) return;

    // Stretching a shot onto the beat must not run into footage another shot
    // starts with, or that moment plays twice and speech gets chopped
    const longestShot = Math.max(
      preset.minShotSec,
      Math.min(preset.maxShotSec, roomBeforeOtherShots(draft.segments, index, start, tailSec)),
    );
    const desired = clamp(end - start, preset.minShotSec, longestShot);
    const snapped = snapToGrid(
      grid,
      cursor + desired,
      cursor + preset.minShotSec,
      cursor + longestShot,
    );
    let duration = (snapped ?? cursor + desired) - cursor;
    duration = Math.min(duration, maxDurationSec - cursor);

    const needed = duration + tailSec;
    if (start + needed > sourceDurationSec) start = Math.max(0, sourceDurationSec - needed);
    if (sourceDurationSec < needed) duration = sourceDurationSec - tailSec;
    if (duration < MIN_USABLE_SEGMENT_SEC) return;

    clips.push({
      ...(source.assetId ? { assetId: source.assetId } : {}),
      sourceStart: round3(start),
      duration: round3(duration),
      outStart: round3(cursor),
      focusX: clamp(Number.isFinite(segment.focusX) ? segment.focusX : 0.5, 0, 1),
      reason: segment.reason,
      transition: clips.length === 0 ? "cut" : transitionOf(segment),
    });
    cursor = round3(cursor + duration);
  });

  if (clips.length === 0) {
    throw new Error("Edit plan has no usable segments");
  }

  return {
    title: draft.title,
    summary: draft.summary,
    hookText: draft.hookText?.trim() || null,
    musicStartSec: round3(musicStartSec),
    durationSec: cursor,
    clips,
    gradeLut: pickGrade(draft.grade, input.gradeOptions ?? [], preset.lutFile),
    captionStyle: pickCaptionStyle(draft.captionStyle, preset.captionStyle),
  };
}
