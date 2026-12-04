import type { SelectOption } from "@/types/common";

export const CAPTION_STYLE_IDS = ["pop", "karaoke", "clean", "none"] as const;
export const TRANSITION_IDS = ["cut", "crossfade"] as const;
export type CaptionStyleId = (typeof CAPTION_STYLE_IDS)[number];
export type TransitionId = (typeof TRANSITION_IDS)[number];

export interface StylePreset {
  id: string;
  label: string;
  brief: string;
  targetDurationSec: number;
  minShotSec: number;
  maxShotSec: number;
  beatsPerCut: number;
  transition: TransitionId;
  crossfadeSec: number;
  lutFile: string | null;
  captionStyle: CaptionStyleId;
  musicVolume: number;
  originalAudioVolume: number;
}

export type PresetSettings = Omit<StylePreset, "id" | "label" | "brief">;

export const BUILT_IN_PRESETS: StylePreset[] = [
  {
    id: "club-recap",
    label: "Club Recap",
    brief:
      "High-energy nightlife recap. Fast cuts locked to the beat, crowd reactions, DJ moments, lights and drops. Open on the most striking visual. No slow establishing shots.",
    targetDurationSec: 30,
    minShotSec: 0.4,
    maxShotSec: 2,
    beatsPerCut: 1,
    transition: "cut",
    crossfadeSec: 0,
    lutFile: "club-neon.cube",
    captionStyle: "pop",
    musicVolume: 1,
    originalAudioVolume: 0.15,
  },
  {
    id: "concert",
    label: "Concert",
    brief:
      "Live performance highlight. Favour the performer, crowd singing along and wide stage shots. Let strong moments breathe a little longer than a club edit.",
    targetDurationSec: 45,
    minShotSec: 0.8,
    maxShotSec: 4,
    beatsPerCut: 2,
    transition: "cut",
    crossfadeSec: 0,
    lutFile: "concert-warm.cube",
    captionStyle: "karaoke",
    musicVolume: 0.9,
    originalAudioVolume: 0.35,
  },
  {
    id: "event-highlights",
    label: "Event Highlights",
    brief:
      "Corporate or social event highlights. Arrivals, speakers, key moments, smiling guests, venue details. Clear story from start to finish. Keep spoken soundbites that carry meaning.",
    targetDurationSec: 60,
    minShotSec: 1.2,
    maxShotSec: 5,
    beatsPerCut: 4,
    transition: "crossfade",
    crossfadeSec: 0.3,
    lutFile: "event-clean.cube",
    captionStyle: "clean",
    musicVolume: 0.6,
    originalAudioVolume: 0.8,
  },
  {
    id: "brand-promo",
    label: "Brand Promo",
    brief:
      "Polished brand promo. Product and brand moments first, hook in the first two seconds, clean composition, end on a strong closing shot suitable for a call to action.",
    targetDurationSec: 30,
    minShotSec: 0.8,
    maxShotSec: 3,
    beatsPerCut: 2,
    transition: "cut",
    crossfadeSec: 0,
    lutFile: "brand-neutral.cube",
    captionStyle: "pop",
    musicVolume: 0.85,
    originalAudioVolume: 0.3,
  },
];

export const DEFAULT_PRESET_ID = "event-highlights";

export const CUSTOM_PRESET_ID_PREFIX = "custom-";
export const NO_LUT_VALUE = "none";

export const TRANSITION_OPTIONS: SelectOption<TransitionId>[] = [
  { value: "cut", label: "Hard cut" },
  { value: "crossfade", label: "Crossfade" },
];

export const CAPTION_STYLE_OPTIONS: SelectOption<CaptionStyleId>[] = [
  { value: "pop", label: "Pop words" },
  { value: "karaoke", label: "Karaoke" },
  { value: "clean", label: "Clean subtitles" },
  { value: "none", label: "No captions" },
];

export const BEATS_PER_CUT_OPTIONS = [1, 2, 4, 8];

export const PRESET_LIMITS = {
  labelMaxLength: 40,
  briefMaxLength: 1000,
  targetDurationSec: { min: 5, max: 600 },
  shotSec: { min: 0.2, max: 30 },
  crossfadeSec: { min: 0.1, max: 1.5, default: 0.3 },
  volume: { min: 0, max: 1.5, step: 0.05 },
} as const;

// Speech captions only make sense when the original audio is loud enough to hear
export const MIN_ORIGINAL_VOLUME_FOR_CAPTIONS = 0.3;

export const NO_MUSIC_TRACK_VALUE = "none";

// Edits may run a little past the preset's target before shots are dropped
export const TARGET_DURATION_TOLERANCE = 1.25;
