import { format as formatDate } from "date-fns";

import { EVENT_MIN_TRANSCRIPT_CHARS_PER_CLIP, EVENT_TRANSCRIPT_CHAR_BUDGET } from "@/config/events";
import type { ExportFormat } from "@/config/export-formats";
import type { StylePreset } from "@/config/presets";
import type { AssetAnalysis, BeatGrid, Keyframe } from "@/features/analysis/types";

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

// Added to the system prompt when the edit draws on several clips from one event
export const EVENT_PLAN_RULES = `
This edit is cut from several source clips filmed at one event, numbered in the order they were recorded. They may come from different phones and people.
- Every shot names its clip with sourceIndex, and its times are inside that clip.
- Tell the story roughly in the order it happened (arrival, build-up, main moment, finale), but open with the strongest shot from anywhere as the hook.
- Use the best clips and skip weak ones. Do not take a shot from every clip just to include it.
- Avoid two near-identical shots of the same moment from different clips back to back.
- Clips can differ in exposure and colour; prefer the cleaner one when two show the same moment.
- Keyframes are only shown for some moments of each clip; stay near them when judging visuals.`;

function formatSeconds(value: number): string {
  return `${value.toFixed(1)}s`;
}

export interface PlanSource {
  fileName: string;
  durationSec: number;
  recordedAt: Date | null;
  analysis: AssetAnalysis;
}

export interface EditPlanPromptInput {
  sources: PlanSource[];
  // Set when the sources are the clips of an event
  eventName: string | null;
  preset: StylePreset;
  format: ExportFormat;
  music: { title: string; durationSec: number; beatGrid: BeatGrid } | null;
  instructions: string | null;
  gradeOptions: string[];
}

function describeScenes(analysis: AssetAnalysis): string {
  return analysis.scenes
    .map((scene, index) => `${index}: ${formatSeconds(scene.start)} - ${formatSeconds(scene.end)}`)
    .join("\n");
}

function describeTranscript(analysis: AssetAnalysis, maxChars = Number.POSITIVE_INFINITY): string {
  if (analysis.transcript.segments.length === 0) return "(no speech detected)";
  const lines: string[] = [];
  let length = 0;
  for (const segment of analysis.transcript.segments) {
    const line = `[${formatSeconds(segment.start)} - ${formatSeconds(segment.end)}] ${segment.text.trim()}`;
    if (length + line.length > maxChars) {
      lines.push("(transcript shortened)");
      break;
    }
    lines.push(line);
    length += line.length + 1;
  }
  return lines.join("\n");
}

// Shares the keyframe budget evenly across clips, spread through each clip
export function selectKeyframes(sources: Pick<PlanSource, "analysis">[], budget: number): Keyframe[][] {
  if (sources.length === 0) return [];
  const perSource = Math.max(1, Math.floor(budget / sources.length));
  const picked = sources.map(({ analysis }) => {
    const keyframes = analysis.keyframes;
    if (keyframes.length <= perSource) return keyframes;
    const step = keyframes.length / perSource;
    return Array.from({ length: perSource }, (_, index) => keyframes[Math.floor(index * step + step / 2)]);
  });
  // More clips than the budget: keep one keyframe for evenly spread clips only
  const total = picked.reduce((sum, list) => sum + list.length, 0);
  if (total <= budget) return picked;
  const keep = new Set(Array.from({ length: budget }, (_, index) => Math.floor((index * sources.length) / budget)));
  return picked.map((list, index) => (keep.has(index) ? list.slice(0, 1) : []));
}

function describeSources(sources: PlanSource[]): string {
  const transcriptChars = Math.max(EVENT_MIN_TRANSCRIPT_CHARS_PER_CLIP, Math.floor(EVENT_TRANSCRIPT_CHAR_BUDGET / sources.length));
  return sources
    .map((source, index) =>
      [
        `Source ${index}: ${source.fileName}, ${formatSeconds(source.durationSec)} long${source.recordedAt ? `, recorded ${formatDate(source.recordedAt, "d MMM HH:mm:ss")}` : ""}.`,
        "Scenes (index: start - end):",
        describeScenes(source.analysis),
        "Transcript:",
        describeTranscript(source.analysis, transcriptChars),
      ].join("\n"),
    )
    .join("\n\n");
}

export function buildEditPlanBrief(input: EditPlanPromptInput): string {
  const { preset, format, music, sources } = input;
  const targetDuration = Math.min(preset.targetDurationSec, format.maxDurationSec);
  const isEvent = sources.length > 1;
  const totalSec = sources.reduce((sum, source) => sum + source.durationSec, 0);

  const musicSection = music
    ? `Music track: "${music.title}", ${formatSeconds(music.durationSec)} long, about ${Math.round(music.beatGrid.bpm)} BPM. Choose musicStartSec so the edit uses an energetic part of the track (often the first chorus or drop, not a quiet intro).`
    : "No music track. Use musicStartSec 0.";

  const header = isEvent
    ? `Event${input.eventName ? `: ${input.eventName}` : ""}. ${sources.length} source clips, ${formatSeconds(totalSec)} of footage in total, in recording order.`
    : `Source video: ${sources[0].fileName}, ${formatSeconds(sources[0].durationSec)} long.`;
  const footage = isEvent
    ? ["", describeSources(sources), "", "Keyframes follow, each labelled with its source, time and scene."]
    : [
        "",
        "Scenes (index: start - end):",
        describeScenes(sources[0].analysis),
        "",
        "Transcript:",
        describeTranscript(sources[0].analysis),
        "",
        "Keyframes follow, each labelled with its time and scene.",
      ];

  return [
    header,
    "",
    `Style: ${preset.label}. ${preset.brief}`,
    `Pacing: shots between ${preset.minShotSec}s and ${preset.maxShotSec}s. Target duration about ${targetDuration}s.`,
    `Output frame: ${format.label}, ${format.width}x${format.height}.`,
    `Original audio level in the mix: ${Math.round(preset.originalAudioVolume * 100)}%.`,
    `Default look: ${preset.transition === "crossfade" ? "crossfades" : "hard cuts"}, grade ${preset.lutFile ?? "none"}, captions ${preset.captionStyle}.`,
    `Grades available: ${input.gradeOptions.length > 0 ? input.gradeOptions.join(", ") : "none installed"}.`,
    musicSection,
    input.instructions ? `\nExtra instructions from the user:\n${input.instructions}` : "",
    ...footage,
  ].join("\n");
}
