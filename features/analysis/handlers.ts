import fs from "node:fs/promises";
import path from "node:path";

import { DATA_PATHS } from "@/config/paths";
import { enqueueJob } from "@/features/jobs/service";
import { getAsset, updateAsset } from "@/features/media/service";

import { transcribeAudio } from "./python";
import { detectScenes, extractKeyframes } from "./scenes";
import type { Transcript } from "./types";

const EMPTY_TRANSCRIPT: Transcript = { language: null, segments: [] };

export async function handleAnalyze(assetId: string): Promise<void> {
  const asset = getAsset(assetId);
  if (!asset.proxyPath || asset.durationSec === null) {
    throw new Error(`Asset ${assetId} has no proxy yet`);
  }
  updateAsset(assetId, { status: "analyzing" });

  const workDir = path.join(DATA_PATHS.work, assetId);
  await fs.mkdir(workDir, { recursive: true });

  const scenes = await detectScenes(asset.proxyPath, workDir, asset.durationSec);
  const keyframes = await extractKeyframes(
    asset.proxyPath,
    path.join(DATA_PATHS.keyframes, assetId),
    scenes,
  );
  // Run after the ffmpeg steps rather than alongside them to stay inside 8 GB of RAM
  const transcript = asset.audioPath ? await transcribeAudio(asset.audioPath) : EMPTY_TRANSCRIPT;

  updateAsset(assetId, { status: "ready", analysis: { transcript, scenes, keyframes } });
  // Insights are extra: a failure there leaves the video ready to edit
  enqueueJob("insights", { assetId });
}
