import fs from "node:fs/promises";
import path from "node:path";

import { ANALYSIS_AUDIO_SAMPLE_RATE, PROXY_BITRATE, PROXY_HEIGHT } from "@/config/media";
import { DATA_PATHS } from "@/config/paths";
import { PermanentJobError } from "@/features/jobs/errors";
import { ffmpegProgressReporter } from "@/features/jobs/progress";
import { enqueueJob } from "@/features/jobs/service";
import { assertDiskSpace } from "@/features/storage/service";
import { env } from "@/lib/env";
import { fileExists } from "@/lib/files";
import { runCommand } from "@/lib/process";

import { probeMedia } from "./probe";
import { getAsset, updateAsset } from "./service";

export async function handleIngest(assetId: string): Promise<void> {
  const asset = getAsset(assetId);
  updateAsset(assetId, { status: "probing", error: null });
  await assertSourceAvailable(asset.sourcePath);

  const probe = await probeMedia(asset.sourcePath);
  if (!probe.hasVideo) throw new Error(`${asset.fileName} has no video stream`);
  const recordedAt = probe.recordedAt ?? (await fs.stat(asset.sourcePath)).mtime;

  updateAsset(assetId, {
    durationSec: probe.durationSec,
    width: probe.width,
    height: probe.height,
    fps: probe.fps,
    hasAudio: probe.hasAudio,
    recordedAt,
  });
  enqueueJob("proxy", { assetId });
}

export async function assertSourceAvailable(filePath: string): Promise<void> {
  if (await fileExists(filePath)) return;
  throw new PermanentJobError(
    `File not found: ${filePath}. If it is on an external drive, connect the drive and retry.`,
  );
}

export function buildProxyArgs(
  sourcePath: string,
  proxyPath: string,
  audioPath: string | null,
): string[] {
  // Scale so the short side is PROXY_HEIGHT, for both landscape and portrait footage
  const scale = `scale='if(gt(iw,ih),-2,${PROXY_HEIGHT})':'if(gt(iw,ih),${PROXY_HEIGHT},-2)'`;
  const args = ["-hide_banner", "-y", "-progress", "pipe:1", "-nostats", "-hwaccel", "videotoolbox", "-i", sourcePath];
  args.push("-map", "0:v:0", "-map", "0:a:0?", "-vf", scale);
  args.push("-c:v", "h264_videotoolbox", "-b:v", PROXY_BITRATE, "-tag:v", "avc1");
  args.push("-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", proxyPath);
  if (audioPath) {
    args.push("-map", "0:a:0", "-ac", "1", "-ar", String(ANALYSIS_AUDIO_SAMPLE_RATE), audioPath);
  }
  return args;
}

export async function handleProxy(assetId: string): Promise<void> {
  const asset = getAsset(assetId);
  updateAsset(assetId, { status: "proxying" });
  await Promise.all([assertSourceAvailable(asset.sourcePath), assertDiskSpace()]);
  await Promise.all([
    fs.mkdir(DATA_PATHS.proxies, { recursive: true }),
    fs.mkdir(DATA_PATHS.audio, { recursive: true }),
  ]);

  const proxyPath = path.join(DATA_PATHS.proxies, `${assetId}.mp4`);
  const audioPath = asset.hasAudio ? path.join(DATA_PATHS.audio, `${assetId}.wav`) : null;
  await runCommand(env.FFMPEG_PATH, buildProxyArgs(asset.sourcePath, proxyPath, audioPath), {
    onStdoutLine: ffmpegProgressReporter(asset.durationSec ?? 0),
  });

  updateAsset(assetId, { proxyPath, audioPath });
  enqueueJob("analyze", { assetId });
}
