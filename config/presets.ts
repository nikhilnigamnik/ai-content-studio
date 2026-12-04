export type CaptionStyleId = "pop" | "karaoke" | "clean" | "none";
export type TransitionId = "cut" | "crossfade";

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

export const STYLE_PRESETS: StylePreset[] = [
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

export function getPreset(id: string): StylePreset | undefined {
  return STYLE_PRESETS.find((preset) => preset.id === id);
}

// Speech captions only make sense when the original audio is loud enough to hear
export const MIN_ORIGINAL_VOLUME_FOR_CAPTIONS = 0.3;

export const NO_MUSIC_TRACK_VALUE = "none";

// Edits may run a little past the preset's target before shots are dropped
export const TARGET_DURATION_TOLERANCE = 1.25;
