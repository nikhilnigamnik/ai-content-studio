import { z } from "zod";

import { env } from "@/lib/env";
import { runCommand } from "@/lib/process";

const tagsSchema = z.record(z.string(), z.string()).optional();

const probeSchema = z.object({
  format: z.object({ duration: z.string().optional(), tags: tagsSchema }),
  streams: z.array(
    z.object({
      codec_type: z.string(),
      tags: tagsSchema,
      width: z.number().optional(),
      height: z.number().optional(),
      r_frame_rate: z.string().optional(),
      duration: z.string().optional(),
    }),
  ),
});

export interface ProbeResult {
  durationSec: number | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  hasVideo: boolean;
  hasAudio: boolean;
  recordedAt: Date | null;
}

// Phones write the local capture time with its offset under the Apple key; creation_time is UTC
const RECORDED_AT_TAGS = ["com.apple.quicktime.creationdate", "creation_time"];
// Cameras without a clock write 1970 or 1904 dates
const EARLIEST_PLAUSIBLE_RECORDING = Date.UTC(2000, 0, 1);

export function parseRecordedAt(tagSets: (Record<string, string> | undefined)[]): Date | null {
  for (const key of RECORDED_AT_TAGS) {
    for (const tags of tagSets) {
      const value = tags?.[key];
      if (!value) continue;
      const date = new Date(value);
      if (Number.isFinite(date.getTime()) && date.getTime() > EARLIEST_PLAUSIBLE_RECORDING) return date;
    }
  }
  return null;
}

export function parseFrameRate(value: string | undefined): number | null {
  if (!value) return null;
  const [numerator, denominator] = value.split("/").map(Number);
  if (!numerator || !denominator) return null;
  return Math.round((numerator / denominator) * 1000) / 1000;
}

export function parseProbeOutput(json: unknown): ProbeResult {
  const data = probeSchema.parse(json);
  const video = data.streams.find((stream) => stream.codec_type === "video");
  const audio = data.streams.find((stream) => stream.codec_type === "audio");
  const duration = Number(data.format.duration ?? video?.duration ?? audio?.duration);

  return {
    durationSec: Number.isFinite(duration) ? duration : null,
    width: video?.width ?? null,
    height: video?.height ?? null,
    fps: parseFrameRate(video?.r_frame_rate),
    hasVideo: video !== undefined,
    hasAudio: audio !== undefined,
    recordedAt: parseRecordedAt([data.format.tags, video?.tags]),
  };
}

export async function probeMedia(filePath: string): Promise<ProbeResult> {
  const { stdout } = await runCommand(env.FFPROBE_PATH, [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    filePath,
  ]);
  return parseProbeOutput(JSON.parse(stdout));
}
