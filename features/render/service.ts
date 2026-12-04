import fs from "node:fs/promises";
import path from "node:path";

import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { DATA_PATHS } from "@/config/paths";
import { MIN_ORIGINAL_VOLUME_FOR_CAPTIONS } from "@/config/presets";
import { resolveLook } from "@/features/edit-plan/look";
import { getEdit, updateEdit } from "@/features/edit-plan/service";
import { PermanentJobError } from "@/features/jobs/errors";
import { ffmpegProgressReporter } from "@/features/jobs/progress";
import { assertSourceAvailable } from "@/features/media/handlers";
import { getAsset } from "@/features/media/service";
import { getMusicTrack } from "@/features/music/service";
import { getPreset } from "@/features/presets/service";
import { assertDiskSpace } from "@/features/storage/service";
import { env } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { fileExists } from "@/lib/files";
import { runCommand } from "@/lib/process";

import { buildAssDocument, mapWordsToTimeline } from "./captions";
import { buildRenderArgs } from "./ffmpeg-command";

const log = createLogger("render");
const LUT_FILE = "grade.cube";
const ASS_FILE = "captions.ass";

export function renderOutputPath(editId: string): string {
  return path.join(DATA_PATHS.renders, `${editId}.mp4`);
}

export async function handleRender(editId: string): Promise<void> {
  const edit = getEdit(editId);
  const asset = getAsset(edit.assetId);
  const preset = getPreset(edit.presetId);
  const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];

  if (!edit.plan) throw new PermanentJobError(`Edit ${editId} has no plan`);
  if (!preset || !format) throw new PermanentJobError(`Edit ${editId} has an unknown preset or format`);

  const isPreview = edit.quality === "preview";
  const videoPath = isPreview ? asset.proxyPath : asset.sourcePath;
  if (!videoPath) throw new PermanentJobError(`${asset.fileName} has no proxy for a preview render`);

  const musicPath = edit.musicTrackId ? getMusicTrack(edit.musicTrackId).path : null;
  await Promise.all([
    assertSourceAvailable(videoPath),
    musicPath ? assertSourceAvailable(musicPath) : Promise.resolve(),
    assertDiskSpace(),
  ]);

  updateEdit(editId, { status: "rendering", error: null });
  const workDir = path.join(DATA_PATHS.work, "edits", editId);
  await Promise.all([
    fs.mkdir(workDir, { recursive: true }),
    fs.mkdir(DATA_PATHS.renders, { recursive: true }),
  ]);

  const look = resolveLook(edit.plan, preset);
  let lutFile: string | null = null;
  if (look.lutFile) {
    const lutSource = path.join(DATA_PATHS.luts, look.lutFile);
    if (await fileExists(lutSource)) {
      await fs.copyFile(lutSource, path.join(workDir, LUT_FILE));
      lutFile = LUT_FILE;
    } else {
      log.warn(`LUT ${look.lutFile} not found, rendering without a grade`);
    }
  }

  const shouldCaptionSpeech =
    asset.hasAudio && preset.originalAudioVolume >= MIN_ORIGINAL_VOLUME_FOR_CAPTIONS;
  const words =
    shouldCaptionSpeech && asset.analysis
      ? mapWordsToTimeline(asset.analysis.transcript, edit.plan.clips)
      : [];
  const ass = buildAssDocument({
    width: format.width,
    height: format.height,
    style: look.captionStyle,
    words,
    hookText: edit.plan.hookText,
    durationSec: edit.plan.durationSec,
  });
  const hasCaptions = ass.includes("Dialogue:");
  if (hasCaptions) await fs.writeFile(path.join(workDir, ASS_FILE), ass);

  const outputPath = renderOutputPath(editId);
  // Render beside the real file and swap it in only on success, so a failed or
  // running render never replaces or leaves behind a broken video
  const partialPath = path.join(DATA_PATHS.renders, `${editId}.partial.mp4`);

  const args = buildRenderArgs({
    plan: edit.plan,
    videoPath,
    hasSourceAudio: asset.hasAudio,
    musicPath,
    format,
    transitions: look.transitions,
    crossfadeSec: look.crossfadeSec,
    musicVolume: preset.musicVolume,
    originalAudioVolume: preset.originalAudioVolume,
    lutFile,
    assFile: hasCaptions ? ASS_FILE : null,
    outputFile: partialPath,
    isPreview,
  });

  try {
    await runCommand(env.FFMPEG_PATH, args, { cwd: workDir, onStdoutLine: ffmpegProgressReporter(edit.plan.durationSec) });
  } catch (error) {
    await fs.rm(partialPath, { force: true });
    throw error;
  }
  await fs.rename(partialPath, outputPath);
  updateEdit(editId, { status: "done", outputPath });
}
