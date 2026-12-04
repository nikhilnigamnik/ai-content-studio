import { z } from "zod";

import { NO_LUT_VALUE, PRESET_LIMITS, TRANSITION_IDS, type PresetSettings } from "@/config/presets";

const { shotSec, volume } = PRESET_LIMITS;

const shotLength = z.coerce.number().min(shotSec.min).max(shotSec.max);
const volumeLevel = z.coerce.number().min(volume.min).max(volume.max);

export const presetFormSchema = z
  .object({
    id: z.string().optional(),
    label: z.string().trim().min(1, "Give the preset a name").max(PRESET_LIMITS.labelMaxLength),
    brief: z.string().trim().min(1, "Describe the style for Claude").max(PRESET_LIMITS.briefMaxLength),
    targetDurationSec: z.coerce
      .number()
      .min(PRESET_LIMITS.targetDurationSec.min)
      .max(PRESET_LIMITS.targetDurationSec.max),
    minShotSec: shotLength,
    maxShotSec: shotLength,
    beatsPerCut: z.coerce.number().int().min(1).max(16),
    transition: z.enum(TRANSITION_IDS),
    crossfadeSec: z.coerce.number().optional(),
    lutFile: z.string().min(1),
    captionStyle: z.enum(["pop", "karaoke", "clean", "none"]),
    musicVolume: volumeLevel,
    originalAudioVolume: volumeLevel,
  })
  .refine((input) => input.maxShotSec >= input.minShotSec, {
    message: "Longest shot must be at least as long as the shortest shot",
    path: ["maxShotSec"],
  })
  .refine(
    (input) =>
      input.transition === "cut" ||
      (input.crossfadeSec !== undefined &&
        input.crossfadeSec >= PRESET_LIMITS.crossfadeSec.min &&
        input.crossfadeSec <= PRESET_LIMITS.crossfadeSec.max),
    {
      message: `Crossfade length must be between ${PRESET_LIMITS.crossfadeSec.min} and ${PRESET_LIMITS.crossfadeSec.max} seconds`,
      path: ["crossfadeSec"],
    },
  )
  .refine((input) => input.transition === "cut" || (input.crossfadeSec ?? 0) < input.minShotSec, {
    message: "Crossfade must be shorter than the shortest shot",
    path: ["crossfadeSec"],
  });

export type PresetFormInput = z.infer<typeof presetFormSchema>;

export interface PresetDraft {
  label: string;
  brief: string;
  settings: PresetSettings;
}

// Form and slider maths can produce values like 0.30000000000000004
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function toPresetDraft(input: PresetFormInput): PresetDraft {
  const isCrossfade = input.transition === "crossfade";
  return {
    label: input.label,
    brief: input.brief,
    settings: {
      targetDurationSec: round(input.targetDurationSec),
      minShotSec: round(input.minShotSec),
      maxShotSec: round(input.maxShotSec),
      beatsPerCut: input.beatsPerCut,
      transition: input.transition,
      crossfadeSec: isCrossfade ? round(input.crossfadeSec ?? 0) : 0,
      lutFile: input.lutFile === NO_LUT_VALUE ? null : input.lutFile,
      captionStyle: input.captionStyle,
      musicVolume: round(input.musicVolume),
      originalAudioVolume: round(input.originalAudioVolume),
    },
  };
}
