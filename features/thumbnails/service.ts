import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { desc, eq } from "drizzle-orm";
import { z } from "zod";

import { CLAUDE_TASKS } from "@/config/ai";
import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { FLUX_INPUT_MAX_SIDE, FLUX_MODELS, THUMBNAIL_CANDIDATE_FRAMES, THUMBNAIL_OPTIONS, THUMBNAIL_SIZE } from "@/config/images";
import { DATA_PATHS } from "@/config/paths";
import { getEdit } from "@/features/edit-plan/service";
import { runFlux } from "@/features/images/workers-ai";
import { PermanentJobError } from "@/features/jobs/errors";
import { brandVoicePrompt, getSettings } from "@/features/settings/service";
import { imageBlock, requestStructured, textBlock, type ContentBlock } from "@/lib/claude";
import { db } from "@/lib/db";
import { thumbnails, type Thumbnail } from "@/lib/db-schema-platform";
import { env } from "@/lib/env";
import { fileExists } from "@/lib/files";
import { runCommand } from "@/lib/process";

import { buildComposeArgs, buildThumbnailAss, candidateTimes } from "./template";

const ASS_FILE = "headline.ass";

const pickSchema = z.object({
  options: z
    .array(
      z.object({
        frameIndex: z.number().describe("Index of the chosen frame"),
        headline: z.string().describe("Two to five words, readable at phone size, no emoji"),
        reason: z.string(),
      }),
    )
    .describe(`Exactly ${THUMBNAIL_OPTIONS} options using different frames`),
});

export function listThumbnails(editId: string): Thumbnail[] {
  return db.select().from(thumbnails).where(eq(thumbnails.editId, editId)).orderBy(desc(thumbnails.createdAt)).all();
}

export function getThumbnail(id: string): Thumbnail {
  const thumbnail = db.select().from(thumbnails).where(eq(thumbnails.id, id)).get();
  if (!thumbnail) throw new Error(`Thumbnail ${id} not found`);
  return thumbnail;
}

export async function deleteThumbnail(id: string): Promise<void> {
  const thumbnail = getThumbnail(id);
  await fs.rm(thumbnail.path, { force: true });
  db.delete(thumbnails).where(eq(thumbnails.id, id)).run();
}

function thumbnailSize(formatId: string): { width: number; height: number } {
  const format = EXPORT_FORMATS[formatId as ExportFormatId];
  return format && format.height > format.width ? { width: 1080, height: 1920 } : THUMBNAIL_SIZE;
}

async function extractFrame(videoPath: string, timeSec: number, outputPath: string): Promise<void> {
  await runCommand(env.FFMPEG_PATH, ["-y", "-ss", String(timeSec), "-i", videoPath, "-frames:v", "1", "-q:v", "2", outputPath]);
}

interface ComposeInput {
  editId: string;
  framePath: string;
  frameSec: number;
  headline: string;
  width: number;
  height: number;
  isEnhanced: boolean;
}

async function compose(input: ComposeInput): Promise<string> {
  const brand = getSettings("brandKit");
  const id = randomUUID();
  const workDir = path.join(DATA_PATHS.work, "thumbnails", id);
  await fs.mkdir(workDir, { recursive: true });
  await fs.mkdir(DATA_PATHS.thumbnails, { recursive: true });
  await fs.writeFile(path.join(workDir, ASS_FILE), buildThumbnailAss({ width: input.width, height: input.height, headline: input.headline, brand }));

  const logoPath = brand.logoPath && (await fileExists(brand.logoPath)) ? brand.logoPath : null;
  const outputPath = path.join(DATA_PATHS.thumbnails, `${id}.jpg`);
  await runCommand(
    env.FFMPEG_PATH,
    buildComposeArgs({
      framePath: input.framePath,
      logoPath,
      assFile: ASS_FILE,
      outputPath,
      width: input.width,
      height: input.height,
      shadeColor: brand.secondaryColor,
    }),
    { cwd: workDir },
  );
  await fs.rm(workDir, { recursive: true, force: true });

  db.insert(thumbnails)
    .values({
      id,
      editId: input.editId,
      path: outputPath,
      framePath: input.framePath,
      headline: input.headline,
      frameSec: input.frameSec,
      isEnhanced: input.isEnhanced,
    })
    .run();
  return id;
}

async function generateOptions(editId: string): Promise<void> {
  const edit = getEdit(editId);
  if (!edit.outputPath || !edit.plan) throw new PermanentJobError("Render the edit before making thumbnails");
  const size = thumbnailSize(edit.formatId);
  const framesDir = path.join(DATA_PATHS.thumbnails, "frames", editId);
  await fs.mkdir(framesDir, { recursive: true });

  const times = candidateTimes(edit.plan.durationSec, THUMBNAIL_CANDIDATE_FRAMES);
  const frames: { path: string; timeSec: number }[] = [];
  for (const [index, timeSec] of times.entries()) {
    const framePath = path.join(framesDir, `${Date.now()}-${index}.jpg`);
    await extractFrame(edit.outputPath, timeSec, framePath);
    frames.push({ path: framePath, timeSec });
  }

  const content: ContentBlock[] = [
    textBlock(
      [
        `Video: ${edit.plan.title}. ${edit.plan.summary}`,
        edit.plan.hookText ? `Hook used in the video: ${edit.plan.hookText}` : "",
        `Brand:\n${brandVoicePrompt()}`,
        `Pick the ${THUMBNAIL_OPTIONS} strongest frames for a ${size.width}x${size.height} thumbnail: sharp, a clear subject or face, strong emotion, room for text at the bottom. Write a different headline for each.`,
      ].join("\n\n"),
    ),
  ];
  for (const [index, frame] of frames.entries()) content.push(textBlock(`Frame ${index}`), await imageBlock(frame.path));

  const { options } = await requestStructured({
    task: CLAUDE_TASKS.thumbnail,
    label: "thumbnail selection",
    system: "You are a designer who makes high click-through thumbnails without misleading viewers.",
    content,
    schema: pickSchema,
  });

  const chosen = options.filter((option) => frames[option.frameIndex]).slice(0, THUMBNAIL_OPTIONS);
  if (chosen.length === 0) throw new Error("Claude did not choose any usable frame");
  for (const option of chosen) {
    const frame = frames[option.frameIndex];
    await compose({ editId, framePath: frame.path, frameSec: frame.timeSec, headline: option.headline, ...size, isEnhanced: false });
  }
  const used = new Set(chosen.map((option) => frames[option.frameIndex].path));
  await Promise.all(frames.filter((frame) => !used.has(frame.path)).map((frame) => fs.rm(frame.path, { force: true })));
}

const ENHANCE_PROMPT =
  "Enhance image 0 into a vivid, sharp, well-lit photo: better lighting, clarity, colour and depth. Keep every person, face, pose, object, composition and setting exactly the same. Do not add text.";

async function enhance(thumbnailId: string): Promise<void> {
  const thumbnail = getThumbnail(thumbnailId);
  const edit = getEdit(thumbnail.editId);
  const size = thumbnailSize(edit.formatId);
  const small = `${thumbnail.framePath}.small.png`;
  await runCommand(env.FFMPEG_PATH, [
    "-y",
    "-i",
    thumbnail.framePath,
    "-vf",
    `scale=${FLUX_INPUT_MAX_SIDE}:${FLUX_INPUT_MAX_SIDE}:force_original_aspect_ratio=decrease`,
    small,
  ]);
  const enhanced = await runFlux({ feature: "thumbnail enhance", model: FLUX_MODELS.default, prompt: ENHANCE_PROMPT, ...size, inputImages: [small] });
  const enhancedFrame = thumbnail.framePath.replace(/\.jpg$/, `-enhanced-${Date.now()}.png`);
  await fs.writeFile(enhancedFrame, enhanced);
  await fs.rm(small, { force: true });
  await compose({
    editId: thumbnail.editId,
    framePath: enhancedFrame,
    frameSec: thumbnail.frameSec,
    headline: thumbnail.headline,
    ...size,
    isEnhanced: true,
  });
}

export async function recomposeWithHeadline(thumbnailId: string, headline: string): Promise<string> {
  const thumbnail = getThumbnail(thumbnailId);
  const size = thumbnailSize(getEdit(thumbnail.editId).formatId);
  return compose({ ...thumbnail, editId: thumbnail.editId, headline, ...size });
}

export async function handleThumbnails(editId: string, thumbnailId?: string, shouldEnhance?: boolean): Promise<void> {
  if (thumbnailId && shouldEnhance) {
    await enhance(thumbnailId);
    return;
  }
  await generateOptions(editId);
}
