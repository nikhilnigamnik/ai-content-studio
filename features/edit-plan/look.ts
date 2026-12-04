import fs from "node:fs/promises";

import { CAPTION_STYLE_IDS, NO_LUT_VALUE, PRESET_LIMITS, type CaptionStyleId, type StylePreset, type TransitionId } from "@/config/presets";
import { DATA_PATHS } from "@/config/paths";

import type { EditPlan } from "./schema";

const LUT_EXTENSION = ".cube";

export interface EditLook {
  lutFile: string | null;
  captionStyle: CaptionStyleId;
  // Transition into each clip; the first entry is always a cut
  transitions: TransitionId[];
  crossfadeSec: number;
}

type LookPreset = Pick<StylePreset, "lutFile" | "captionStyle" | "transition" | "crossfadeSec">;

// Grades Claude and the editor can pick: every LUT in the data folder
export async function listGradeOptions(): Promise<string[]> {
  const entries = await fs.readdir(DATA_PATHS.luts).catch(() => []);
  return entries.filter((name) => name.endsWith(LUT_EXTENSION)).sort();
}

// Cut-only presets have no crossfade length, so a crossfade Claude or the user adds uses the default
export function crossfadeSecFor(preset: Pick<StylePreset, "crossfadeSec">): number {
  return preset.crossfadeSec > 0 ? preset.crossfadeSec : PRESET_LIMITS.crossfadeSec.default;
}

export function resolveLook(plan: EditPlan, preset: LookPreset): EditLook {
  return {
    lutFile: plan.gradeLut === undefined ? preset.lutFile : plan.gradeLut,
    captionStyle: plan.captionStyle ?? preset.captionStyle,
    transitions: plan.clips.map((clip, index) => (index === 0 ? "cut" : (clip.transition ?? preset.transition))),
    crossfadeSec: crossfadeSecFor(preset),
  };
}

// Footage each clip must have beyond its own length, for the next clip to fade over
export function tailSecFor(transitions: TransitionId[], preset: Pick<StylePreset, "crossfadeSec">): number {
  return transitions.includes("crossfade") ? crossfadeSecFor(preset) : 0;
}

export function pickGrade(value: string | undefined, options: string[], fallback: string | null): string | null {
  if (value === NO_LUT_VALUE) return null;
  return value && options.includes(value) ? value : fallback;
}

export function pickCaptionStyle(value: string | undefined, fallback: CaptionStyleId): CaptionStyleId {
  return CAPTION_STYLE_IDS.find((style) => style === value) ?? fallback;
}
