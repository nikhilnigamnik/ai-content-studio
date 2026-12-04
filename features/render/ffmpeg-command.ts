import type { ExportFormat } from "@/config/export-formats";
import type { TransitionId } from "@/config/presets";
import type { EditPlan } from "@/features/edit-plan/schema";

const AUDIO_SAMPLE_RATE = 48000;
const MICRO_FADE_SEC = 0.01;
const MUSIC_FADE_IN_SEC = 0.3;
const MUSIC_FADE_OUT_SEC = 1.5;
const PREVIEW_BITRATE = "4M";

export interface ClipInput {
  path: string;
  hasAudio: boolean;
}

export interface RenderCommandInput {
  plan: EditPlan;
  // One per plan clip, so an event edit can cut between files
  clipInputs: ClipInput[];
  musicPath: string | null;
  format: ExportFormat;
  // Transition into each clip; the first is ignored
  transitions: TransitionId[];
  crossfadeSec: number;
  musicVolume: number;
  originalAudioVolume: number;
  // Paths are relative to the ffmpeg working directory so they need no filtergraph escaping
  lutFile: string | null;
  assFile: string | null;
  outputFile: string;
  isPreview: boolean;
}

function n(value: number): string {
  return Number(value.toFixed(3)).toString();
}

function cropExpression(focusX: number): string {
  return `'max(0,min(iw-ow,iw*${n(focusX)}-ow/2))'`;
}

export function buildRenderArgs(input: RenderCommandInput): string[] {
  const { plan, format } = input;
  const clips = plan.clips;
  const fadesInto = (index: number) => index > 0 && input.transitions[index] === "crossfade";
  // A clip followed by a crossfade carries extra footage for the next clip to fade over
  const inputLength = (index: number) => clips[index].duration + (fadesInto(index + 1) ? input.crossfadeSec : 0);
  const total = plan.durationSec;

  const args: string[] = ["-hide_banner", "-y", "-progress", "pipe:1", "-nostats"];
  if (input.clipInputs.length !== clips.length) throw new Error("Every clip needs an input file");
  clips.forEach((clip, index) => {
    args.push("-ss", n(clip.sourceStart), "-t", n(inputLength(index)), "-i", input.clipInputs[index].path);
  });

  const musicInputIndex = clips.length;
  const hasMusic = input.musicPath !== null && input.musicVolume > 0;
  if (hasMusic) {
    args.push("-ss", n(plan.musicStartSec), "-t", n(total), "-i", input.musicPath!);
  }

  const filters: string[] = [];
  clips.forEach((clip, index) => {
    filters.push(
      `[${index}:v]scale=${format.width}:${format.height}:force_original_aspect_ratio=increase,` +
        `crop=${format.width}:${format.height}:${cropExpression(clip.focusX)}:'(ih-oh)/2',` +
        // concat outputs the AVTB time base and xfade needs both inputs to match, so every clip uses it
        `setsar=1,format=yuv420p,setpts=PTS-STARTPTS,fps=${format.fps},settb=AVTB[v${index}]`,
    );
  });

  if (clips.length === 1) {
    filters.push(`[v0]null[vjoined]`);
  } else if (!clips.some((_, index) => fadesInto(index))) {
    const inputs = clips.map((_, index) => `[v${index}]`).join("");
    filters.push(`${inputs}concat=n=${clips.length}:v=1:a=0[vjoined]`);
  } else {
    // Join clip by clip: a crossfade starts where the next clip's slot begins on the
    // timeline, so captions and music stay in sync with plan.clips[].outStart
    let previous = "v0";
    let joinedLength = inputLength(0);
    clips.slice(1).forEach((_, offsetIndex) => {
      const index = offsetIndex + 1;
      const label = index === clips.length - 1 ? "vjoined" : `j${index}`;
      if (fadesInto(index)) {
        const offset = joinedLength - input.crossfadeSec;
        filters.push(
          `[${previous}][v${index}]xfade=transition=fade:duration=${n(input.crossfadeSec)}:offset=${n(offset)}[${label}]`,
        );
        joinedLength = offset + inputLength(index);
      } else {
        filters.push(`[${previous}][v${index}]concat=n=2:v=1:a=0[${label}]`);
        joinedLength += inputLength(index);
      }
      previous = label;
    });
  }

  const videoChain: string[] = [];
  if (input.lutFile) videoChain.push(`lut3d=file=${input.lutFile}`);
  if (input.assFile) videoChain.push(`ass=${input.assFile}`);
  filters.push(`[vjoined]${videoChain.length > 0 ? videoChain.join(",") : "null"}[vout]`);

  const audioLabels: string[] = [];
  const audioFormat = `aformat=sample_rates=${AUDIO_SAMPLE_RATE}:channel_layouts=stereo`;

  const hasSourceAudio = input.clipInputs.some((clipInput) => clipInput.hasAudio);
  if (hasSourceAudio && input.originalAudioVolume > 0) {
    clips.forEach((clip, index) => {
      if (!input.clipInputs[index].hasAudio) {
        // A silent clip still needs audio of its length, or the joined sound drifts out of sync
        filters.push(`anullsrc=r=${AUDIO_SAMPLE_RATE}:cl=stereo:d=${n(clip.duration)}[a${index}]`);
        return;
      }
      const fadeOutStart = Math.max(0, clip.duration - MICRO_FADE_SEC);
      filters.push(
        `[${index}:a]atrim=0:${n(clip.duration)},asetpts=PTS-STARTPTS,${audioFormat},` +
          `afade=t=in:d=${MICRO_FADE_SEC},afade=t=out:st=${n(fadeOutStart)}:d=${MICRO_FADE_SEC}[a${index}]`,
      );
    });
    const inputs = clips.map((_, index) => `[a${index}]`).join("");
    filters.push(
      `${inputs}concat=n=${clips.length}:v=0:a=1,volume=${n(input.originalAudioVolume)}[orig]`,
    );
    audioLabels.push("[orig]");
  }

  if (hasMusic) {
    const fadeOutStart = Math.max(0, total - MUSIC_FADE_OUT_SEC);
    filters.push(
      `[${musicInputIndex}:a]atrim=0:${n(total)},asetpts=PTS-STARTPTS,${audioFormat},` +
        `volume=${n(input.musicVolume)},afade=t=in:d=${MUSIC_FADE_IN_SEC},` +
        `afade=t=out:st=${n(fadeOutStart)}:d=${MUSIC_FADE_OUT_SEC}[music]`,
    );
    audioLabels.push("[music]");
  }

  if (audioLabels.length === 2) {
    filters.push(`${audioLabels.join("")}amix=inputs=2:duration=longest:normalize=0[aout]`);
  } else if (audioLabels.length === 1) {
    filters.push(`${audioLabels[0]}anull[aout]`);
  }

  const bitrate = input.isPreview ? PREVIEW_BITRATE : format.videoBitrate;
  args.push("-filter_complex", filters.join(";"), "-map", "[vout]");
  if (audioLabels.length > 0) {
    args.push("-map", "[aout]", "-c:a", "aac", "-b:a", "192k");
  } else {
    args.push("-an");
  }
  args.push(
    "-c:v",
    "h264_videotoolbox",
    "-b:v",
    bitrate,
    "-profile:v",
    "high",
    "-tag:v",
    "avc1",
    "-movflags",
    "+faststart",
    "-t",
    n(total),
    input.outputFile,
  );
  return args;
}
