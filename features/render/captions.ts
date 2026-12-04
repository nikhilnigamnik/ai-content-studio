import type { CaptionStyleId } from "@/config/presets";
import type { Transcript, TranscriptWord } from "@/features/analysis/types";
import type { ResolvedClip } from "@/features/edit-plan/schema";

const HOOK_DURATION_SEC = 2.5;
const POP_WORDS_PER_CHUNK = 3;
const KARAOKE_WORDS_PER_CHUNK = 6;
const CLEAN_WORDS_PER_CHUNK = 8;
const MAX_CHUNK_GAP_SEC = 0.6;

// ASS colours are &HAABBGGRR
const WHITE = "&H00FFFFFF";
const BLACK = "&H00000000";
const HIGHLIGHT = "&H0000E5FF";
const SHADOW = "&H80000000";

// Each clip's words come from its own video's transcript (event edits cut between videos);
// a clip whose transcript is null has no captions
export function mapWordsToTimeline(clips: ResolvedClip[], transcriptFor: (clip: ResolvedClip) => Transcript | null): TranscriptWord[] {
  const mapped: TranscriptWord[] = [];

  for (const clip of clips) {
    const words = transcriptFor(clip)?.segments.flatMap((segment) => segment.words) ?? [];
    const clipEnd = clip.sourceStart + clip.duration;
    for (const word of words) {
      if (word.start < clip.sourceStart || word.start >= clipEnd) continue;
      const start = clip.outStart + (word.start - clip.sourceStart);
      const end = Math.min(clip.outStart + (word.end - clip.sourceStart), clip.outStart + clip.duration);
      mapped.push({ word: word.word.trim(), start, end: Math.max(end, start + 0.05) });
    }
  }

  return mapped.filter((word) => word.word.length > 0).sort((a, b) => a.start - b.start);
}

export function chunkWords(words: TranscriptWord[], maxWords: number): TranscriptWord[][] {
  const chunks: TranscriptWord[][] = [];
  let current: TranscriptWord[] = [];

  for (const word of words) {
    const previous = current.at(-1);
    const isGap = previous !== undefined && word.start - previous.end > MAX_CHUNK_GAP_SEC;
    const endsSentence = previous !== undefined && /[.!?]$/.test(previous.word);
    if (current.length >= maxWords || isGap || endsSentence) {
      chunks.push(current);
      current = [];
    }
    current.push(word);
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

export function formatAssTime(seconds: number): string {
  const totalCs = Math.max(0, Math.round(seconds * 100));
  const hours = Math.floor(totalCs / 360000);
  const minutes = Math.floor((totalCs % 360000) / 6000);
  const secs = Math.floor((totalCs % 6000) / 100);
  const cs = totalCs % 100;
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

export function escapeAssText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/[{}]/g, "").replace(/\r?\n/g, " ");
}

function dialogue(start: number, end: number, style: string, text: string): string {
  return `Dialogue: 0,${formatAssTime(start)},${formatAssTime(end)},${style},,0,0,0,,${text}`;
}

function popEvents(words: TranscriptWord[]): string[] {
  const events: string[] = [];
  for (const chunk of chunkWords(words, POP_WORDS_PER_CHUNK)) {
    chunk.forEach((active, index) => {
      const end = chunk[index + 1]?.start ?? active.end;
      const text = chunk
        .map((word) =>
          word === active
            ? `{\\c${HIGHLIGHT}\\fscx112\\fscy112}${escapeAssText(word.word)}{\\r}`
            : escapeAssText(word.word),
        )
        .join(" ");
      events.push(dialogue(active.start, Math.max(end, active.start + 0.08), "Pop", text));
    });
  }
  return events;
}

function karaokeEvents(words: TranscriptWord[]): string[] {
  return chunkWords(words, KARAOKE_WORDS_PER_CHUNK).map((chunk) => {
    const start = chunk[0].start;
    const end = chunk.at(-1)!.end;
    const text = chunk
      .map((word, index) => {
        const next = chunk[index + 1]?.start ?? word.end;
        const centiseconds = Math.max(1, Math.round((next - word.start) * 100));
        return `{\\kf${centiseconds}}${escapeAssText(word.word)}`;
      })
      .join(" ");
    return dialogue(start, end, "Karaoke", text);
  });
}

function cleanEvents(words: TranscriptWord[]): string[] {
  return chunkWords(words, CLEAN_WORDS_PER_CHUNK).map((chunk) =>
    dialogue(
      chunk[0].start,
      chunk.at(-1)!.end,
      "Clean",
      chunk.map((word) => escapeAssText(word.word)).join(" "),
    ),
  );
}

export interface BuildAssInput {
  width: number;
  height: number;
  style: CaptionStyleId;
  words: TranscriptWord[];
  hookText: string | null;
  durationSec: number;
}

export function buildAssDocument(input: BuildAssInput): string {
  const { width, height } = input;
  const base = Math.round(Math.min(width, height) / 1080 * 100) / 100;
  const font = "Helvetica Neue";
  const size = (value: number) => Math.round(value * base);
  const lowerMargin = Math.round(height * 0.22);

  const styles = [
    `Style: Pop,${font},${size(86)},${WHITE},${WHITE},${BLACK},${SHADOW},-1,0,0,0,100,100,0,0,1,${size(6)},${size(2)},2,60,60,${lowerMargin},1`,
    `Style: Karaoke,${font},${size(64)},${HIGHLIGHT},${WHITE},${BLACK},${SHADOW},-1,0,0,0,100,100,0,0,1,${size(5)},${size(2)},2,60,60,${lowerMargin},1`,
    `Style: Clean,${font},${size(52)},${WHITE},${WHITE},${BLACK},${SHADOW},0,0,0,0,100,100,0,0,1,${size(3)},${size(1)},2,80,80,${Math.round(height * 0.08)},1`,
    `Style: Hook,${font},${size(96)},${WHITE},${WHITE},${BLACK},${SHADOW},-1,0,0,0,100,100,0,0,1,${size(7)},${size(3)},8,60,60,${Math.round(height * 0.12)},1`,
  ];

  const events: string[] = [];
  if (input.hookText) {
    const hookEnd = Math.min(HOOK_DURATION_SEC, input.durationSec);
    events.push(dialogue(0, hookEnd, "Hook", `{\\fad(150,250)}${escapeAssText(input.hookText)}`));
  }
  if (input.style === "pop") events.push(...popEvents(input.words));
  if (input.style === "karaoke") events.push(...karaokeEvents(input.words));
  if (input.style === "clean") events.push(...cleanEvents(input.words));

  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    ...styles,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...events,
    "",
  ].join("\n");
}
