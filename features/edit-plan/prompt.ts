import type { ExportFormat } from "@/config/export-formats";
import type { StylePreset } from "@/config/presets";
import type { AssetAnalysis, BeatGrid } from "@/features/analysis/types";

export const EDIT_PLAN_SYSTEM_PROMPT = `You are a senior video editor who cuts event, concert and promo footage into social media edits.

You receive one source video, described by scene boundaries, a time-coded transcript and keyframes (stills taken from the middle of scenes, each labelled with its time). You choose the shots for one edit in playback order.

How to choose shots:
- Pick moments that look strong in the keyframes: clear subjects, faces, energy, light, motion. Skip blurry, dark, empty or transitional moments.
- Open with the most striking shot. The first two seconds decide whether people keep watching.
- Build a short arc: hook, build, peak, strong closing shot.
- Keep each shot inside a single scene so a hidden camera cut does not land mid-shot.
- Do not reuse the same moment twice. Vary wide, medium and close shots where the footage allows.
- When the transcript has meaningful speech and the style keeps original audio, cut on sentence boundaries so words are not chopped.
- Shot lengths should follow the style's pacing. Cut points will be snapped to the music beat afterwards, so approximate lengths are fine.
- Only use times inside the source duration. You can only judge visuals for times near a keyframe, so stay close to them.
- focusX is where the main subject sits horizontally (0 left, 1 right). It is used to crop wide footage to vertical, so judge it from the nearest keyframe.
- hookText is optional. Use it only when a short on-screen line clearly helps, and never repeat what is said in the audio.

How to choose the look:
- transitionIn for each shot: the style gives a default. Hard cuts on the beat are the norm for energetic edits; use a crossfade only where the mood or location changes, or into the closing shot. Never crossfade every shot in a fast edit.
- grade: start from the style's default grade. Pick another from the list only when the keyframes clearly call for it (for example daylight footage in a club style), or none when the footage is already well graded.
- captionStyle: start from the style's default. Use none when there is no meaningful speech and no hook line.

Aim for the target duration, but never pad: if the footage only supports a shorter edit, make it shorter. The last shot you list is the closing shot, so do not add spare or filler shots after it.`;

function formatSeconds(value: number): string {
  return `${value.toFixed(1)}s`;
}

export interface EditPlanPromptInput {
  fileName: string;
  durationSec: number;
  analysis: AssetAnalysis;
  preset: StylePreset;
  format: ExportFormat;
  music: { title: string; durationSec: number; beatGrid: BeatGrid } | null;
  instructions: string | null;
  gradeOptions: string[];
}

export function buildEditPlanBrief(input: EditPlanPromptInput): string {
  const { preset, format, analysis, music } = input;
  const targetDuration = Math.min(preset.targetDurationSec, format.maxDurationSec);

  const scenes = analysis.scenes
    .map((scene, index) => `${index}: ${formatSeconds(scene.start)} - ${formatSeconds(scene.end)}`)
    .join("\n");

  const transcript =
    analysis.transcript.segments.length === 0
      ? "(no speech detected)"
      : analysis.transcript.segments
          .map((segment) => `[${formatSeconds(segment.start)} - ${formatSeconds(segment.end)}] ${segment.text.trim()}`)
          .join("\n");

  const musicSection = music
    ? `Music track: "${music.title}", ${formatSeconds(music.durationSec)} long, about ${Math.round(music.beatGrid.bpm)} BPM. Choose musicStartSec so the edit uses an energetic part of the track (often the first chorus or drop, not a quiet intro).`
    : "No music track. Use musicStartSec 0.";

  return [
    `Source video: ${input.fileName}, ${formatSeconds(input.durationSec)} long.`,
    "",
    `Style: ${preset.label}. ${preset.brief}`,
    `Pacing: shots between ${preset.minShotSec}s and ${preset.maxShotSec}s. Target duration about ${targetDuration}s.`,
    `Output frame: ${format.label}, ${format.width}x${format.height}.`,
    `Original audio level in the mix: ${Math.round(preset.originalAudioVolume * 100)}%.`,
    `Default look: ${preset.transition === "crossfade" ? "crossfades" : "hard cuts"}, grade ${preset.lutFile ?? "none"}, captions ${preset.captionStyle}.`,
    `Grades available: ${input.gradeOptions.length > 0 ? input.gradeOptions.join(", ") : "none installed"}.`,
    musicSection,
    input.instructions ? `\nExtra instructions from the user:\n${input.instructions}` : "",
    "",
    "Scenes (index: start - end):",
    scenes,
    "",
    "Transcript:",
    transcript,
    "",
    "Keyframes follow, each labelled with its time and scene.",
  ].join("\n");
}
