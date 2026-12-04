import fs from "node:fs/promises";
import path from "node:path";

import { DATA_PATHS } from "@/config/paths";
import { env } from "@/lib/env";
import { runCommand } from "@/lib/process";

import { getAsset } from "./service";

const FRAME_WIDTH = 320;
// Round to a tenth of a second so nearby requests share one cached file
const FRAME_TIME_PRECISION = 10;

export async function getFramePath(assetId: string, timeSec: number): Promise<string> {
  const asset = getAsset(assetId);
  if (!asset.proxyPath || asset.durationSec === null) throw new Error("This video has no proxy yet");

  const time = Math.round(Math.min(Math.max(timeSec, 0), asset.durationSec - 0.05) * FRAME_TIME_PRECISION) / FRAME_TIME_PRECISION;
  const dir = path.join(DATA_PATHS.work, "frames", assetId);
  const framePath = path.join(dir, `${time.toFixed(1)}.jpg`);

  const exists = await fs
    .access(framePath)
    .then(() => true)
    .catch(() => false);
  if (exists) return framePath;

  await fs.mkdir(dir, { recursive: true });
  await runCommand(env.FFMPEG_PATH, [
    "-hide_banner",
    "-y",
    "-ss",
    String(time),
    "-i",
    asset.proxyPath,
    "-frames:v",
    "1",
    "-vf",
    `scale=${FRAME_WIDTH}:-2`,
    "-q:v",
    "5",
    framePath,
  ]);
  return framePath;
}
