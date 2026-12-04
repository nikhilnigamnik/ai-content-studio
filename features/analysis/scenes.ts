import fs from "node:fs/promises";
import path from "node:path";

import {
  KEYFRAME_WIDTH,
  MAX_KEYFRAMES_PER_ASSET,
  MIN_SCENE_DURATION_SEC,
  SCENE_CHANGE_THRESHOLD,
} from "@/config/media";
import { env } from "@/lib/env";
import { runCommand } from "@/lib/process";

import type { Keyframe, Scene } from "./types";

// Long continuous takes get split into windows so Claude still sees the whole timeline
const MIN_WINDOW_SEC = 10;

export function parseSceneTimes(metadataLog: string): number[] {
  const times: number[] = [];
  for (const match of metadataLog.matchAll(/pts_time:([\d.]+)/g)) {
    const time = Number(match[1]);
    if (Number.isFinite(time)) times.push(time);
  }
  return times;
}

export function buildScenes(cutTimes: number[], durationSec: number): Scene[] {
  const boundaries = [0, ...cutTimes.filter((time) => time > 0 && time < durationSec), durationSec];
  const scenes: Scene[] = [];

  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const start = boundaries[index];
    const end = boundaries[index + 1];
    const previous = scenes.at(-1);
    if (previous && end - start < MIN_SCENE_DURATION_SEC) {
      previous.end = end;
      continue;
    }
    scenes.push({ start, end });
  }

  const windowSec = Math.max(MIN_WINDOW_SEC, durationSec / MAX_KEYFRAMES_PER_ASSET);
  return scenes.flatMap((scene) => {
    const length = scene.end - scene.start;
    if (length <= windowSec * 1.5) return [scene];
    const parts = Math.ceil(length / windowSec);
    return Array.from({ length: parts }, (_, part) => ({
      start: scene.start + (length / parts) * part,
      end: scene.start + (length / parts) * (part + 1),
    }));
  });
}

export function pickKeyframeTimes(scenes: Scene[], maxKeyframes: number): Array<{ time: number; sceneIndex: number }> {
  const indexes =
    scenes.length <= maxKeyframes
      ? scenes.map((_, index) => index)
      : Array.from({ length: maxKeyframes }, (_, slot) =>
          Math.floor((slot * scenes.length) / maxKeyframes),
        );
  return indexes.map((sceneIndex) => {
    const scene = scenes[sceneIndex];
    return { time: Math.round(((scene.start + scene.end) / 2) * 1000) / 1000, sceneIndex };
  });
}

export async function detectScenes(proxyPath: string, workDir: string, durationSec: number): Promise<Scene[]> {
  const logFile = path.join(workDir, "scenes.log");
  await runCommand(
    env.FFMPEG_PATH,
    [
      "-hide_banner",
      "-i",
      proxyPath,
      "-an",
      "-vf",
      `scale=320:-2,select='gt(scene,${SCENE_CHANGE_THRESHOLD})',metadata=print:file=scenes.log`,
      "-f",
      "null",
      "-",
    ],
    { cwd: workDir },
  );
  const log = await fs.readFile(logFile, "utf8").catch(() => "");
  return buildScenes(parseSceneTimes(log), durationSec);
}

export async function extractKeyframes(
  proxyPath: string,
  outputDir: string,
  scenes: Scene[],
): Promise<Keyframe[]> {
  await fs.mkdir(outputDir, { recursive: true });
  const keyframes: Keyframe[] = [];

  for (const { time, sceneIndex } of pickKeyframeTimes(scenes, MAX_KEYFRAMES_PER_ASSET)) {
    const framePath = path.join(outputDir, `${String(sceneIndex).padStart(4, "0")}.jpg`);
    await runCommand(env.FFMPEG_PATH, [
      "-hide_banner",
      "-y",
      "-ss",
      String(time),
      "-i",
      proxyPath,
      "-frames:v",
      "1",
      "-vf",
      `scale=${KEYFRAME_WIDTH}:-2`,
      "-q:v",
      "4",
      framePath,
    ]);
    keyframes.push({ time, sceneIndex, path: framePath });
  }
  return keyframes;
}
