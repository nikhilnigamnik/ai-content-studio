import type { CaptionStyleId, TransitionId } from "@/config/presets";

import type { EditPlan, ResolvedClip } from "./schema";

export const MIN_MANUAL_SHOT_SEC = 0.2;

export interface ManualClip {
  // Source video of an event edit's shot; left out for single-video edits
  assetId?: string;
  sourceStart: number;
  duration: number;
  focusX: number;
  reason: string;
  transition: TransitionId;
}

export interface ManualLook {
  gradeLut: string | null;
  captionStyle: CaptionStyleId;
}

export interface RebuildTimelineInput {
  plan: EditPlan;
  clips: ManualClip[];
  hookText: string | null;
  look: ManualLook;
  // Length of the video the clip comes from
  sourceDurationOf: (clip: ManualClip) => number;
  tailSec: number;
  maxDurationSec: number;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

// Manual edits are kept as the user made them (no beat snapping); this only
// keeps every shot inside the source and lays the shots end to end again
export function rebuildTimeline(input: RebuildTimelineInput): EditPlan {
  const { tailSec, maxDurationSec } = input;
  const clips: ResolvedClip[] = [];
  let cursor = 0;

  for (const clip of input.clips) {
    if (cursor >= maxDurationSec - MIN_MANUAL_SHOT_SEC) break;
    const sourceDurationSec = input.sourceDurationOf(clip);
    const maxLength = Math.max(MIN_MANUAL_SHOT_SEC, sourceDurationSec - tailSec);
    let duration = clamp(clip.duration, MIN_MANUAL_SHOT_SEC, maxLength);
    duration = Math.min(duration, maxDurationSec - cursor);
    const sourceStart = clamp(clip.sourceStart, 0, Math.max(0, sourceDurationSec - duration - tailSec));

    clips.push({
      ...(clip.assetId ? { assetId: clip.assetId } : {}),
      sourceStart: round3(sourceStart),
      duration: round3(duration),
      outStart: round3(cursor),
      focusX: clamp(Number.isFinite(clip.focusX) ? clip.focusX : 0.5, 0, 1),
      reason: clip.reason,
      transition: clips.length === 0 ? "cut" : clip.transition,
    });
    cursor = round3(cursor + duration);
  }

  if (clips.length === 0) throw new Error("An edit needs at least one shot");

  return {
    ...input.plan,
    hookText: input.hookText?.trim() || null,
    durationSec: cursor,
    clips,
    gradeLut: input.look.gradeLut,
    captionStyle: input.look.captionStyle,
  };
}
