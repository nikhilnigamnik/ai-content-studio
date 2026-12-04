import fs from "node:fs/promises";
import path from "node:path";

import { CLAUDE_TASKS } from "@/config/ai";
import {
  FLUX_INPUT_MAX_SIDE,
  FLUX_MODELS,
  FLUX_OUTPUT_MAX_SIDE,
  FLUX_OUTPUT_MIN_SIDE,
  RETOUCH_PROMPTS,
  SOCIAL_IMAGE_FORMATS,
  type SocialImageFormatId,
} from "@/config/images";
import { recordAudit } from "@/features/audit/service";
import { PermanentJobError } from "@/features/jobs/errors";
import { imageBlock, requestStructured, textBlock } from "@/lib/claude";
import { env } from "@/lib/env";
import { CommandError, runCommand } from "@/lib/process";

import { interpretedEditSchema, type ImageOperation, type InterpretedEdit } from "./schema";
import { addVersion, claudePreview, currentVersion, getImage, imageDir, imageSize, newVersionPath, updateImage } from "./service";
import { runFlux } from "./workers-ai";

const REMOVE_BG_BINARY = path.resolve("bin/remove-bg");

async function ffmpeg(args: string[]): Promise<void> {
  await runCommand(env.FFMPEG_PATH, ["-y", "-loglevel", "error", ...args]);
}

// Keeps the aspect ratio inside FLUX's output limits, in multiples of 16
export function fluxOutputSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, FLUX_OUTPUT_MAX_SIDE / Math.max(width, height));
  const fit = (value: number) => Math.max(FLUX_OUTPUT_MIN_SIDE, Math.round((value * scale) / 16) * 16);
  return { width: fit(width), height: fit(height) };
}

async function fluxInput(sourcePath: string, name: string, imageId: string): Promise<string> {
  const target = path.join(imageDir(imageId), `.${name}-input.png`);
  await ffmpeg(["-i", sourcePath, "-vf", `scale=${FLUX_INPUT_MAX_SIDE}:${FLUX_INPUT_MAX_SIDE}:force_original_aspect_ratio=decrease`, target]);
  return target;
}

async function runFluxEdit(imageId: string, sourcePath: string, prompt: string, references: string[] = []): Promise<string> {
  const source = await imageSize(sourcePath);
  const size = fluxOutputSize(source.width, source.height);
  const inputs = [await fluxInput(sourcePath, "source", imageId)];
  for (const [index, reference] of references.entries()) inputs.push(await fluxInput(reference, `ref-${index}`, imageId));
  const bytes = await runFlux({ feature: "image edit", model: FLUX_MODELS.default, prompt, ...size, inputImages: inputs });
  await Promise.all(inputs.map((input) => fs.rm(input, { force: true })));
  const output = newVersionPath(imageId);
  await fs.writeFile(output, bytes);
  return output;
}

async function removeBackground(imageId: string, sourcePath: string): Promise<string> {
  await fs.access(REMOVE_BG_BINARY).catch(() => {
    throw new PermanentJobError("Background removal tool is missing. Run pnpm tools:build once.");
  });
  const output = newVersionPath(imageId);
  try {
    await runCommand(REMOVE_BG_BINARY, [sourcePath, output]);
  } catch (error) {
    if (error instanceof CommandError && error.stderrTail.includes("no foreground")) {
      throw new PermanentJobError("No clear subject (person, product or animal) was found to cut out of this image");
    }
    throw error;
  }
  return output;
}

async function backgroundFill(imageId: string, sourcePath: string, fill: { color: string } | { imagePath: string }): Promise<string> {
  const cutout = await removeBackground(imageId, sourcePath);
  const { width, height } = await imageSize(cutout);
  const output = newVersionPath(imageId);
  if ("color" in fill) {
    await ffmpeg([
      "-f", "lavfi", "-i", `color=c=${fill.color}:s=${width}x${height}`,
      "-i", cutout,
      "-filter_complex", "[0:v][1:v]overlay=0:0:format=auto", "-frames:v", "1", output,
    ]);
  } else {
    await ffmpeg([
      "-i", fill.imagePath,
      "-i", cutout,
      "-filter_complex", `[0:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}[bg];[bg][1:v]overlay=0:0:format=auto`,
      "-frames:v", "1", output,
    ]);
  }
  await fs.rm(cutout, { force: true });
  return output;
}

async function upscale(imageId: string, sourcePath: string, factor: 2 | 4): Promise<string> {
  const output = newVersionPath(imageId);
  await ffmpeg(["-i", sourcePath, "-vf", `scale=iw*${factor}:ih*${factor}:flags=lanczos,unsharp=5:5:0.6:5:5:0.0`, output]);
  return output;
}

async function adjust(imageId: string, sourcePath: string, values: { brightness: number; contrast: number; saturation: number }): Promise<string> {
  const output = newVersionPath(imageId);
  await ffmpeg(["-i", sourcePath, "-vf", `eq=brightness=${values.brightness}:contrast=${values.contrast}:saturation=${values.saturation}`, output]);
  return output;
}

export async function interpretInstruction(sourcePath: string, text: string): Promise<InterpretedEdit> {
  return requestStructured({
    task: CLAUDE_TASKS.imageEdit,
    label: "image edit instruction",
    system: `You turn a user's plain-language photo edit request into one operation.
- removeBackground: cut out the subject on transparency.
- backgroundColor: cut out and put on a flat colour (give a hex colour).
- backgroundScene: cut out and place in a new generated scene (write the image-model prompt describing the new scene and saying to keep the subject unchanged).
- aiEdit: any other content change (objects, clothes, style, lighting, sky). Write a precise image-model prompt that refers to the photo as "image 0" and says what must stay unchanged.
- retouch: skin and portrait clean-up.
- upscale: make larger or sharper.
- adjust: brightness, contrast or saturation only.`,
    content: [textBlock(`Request: ${text}`), await imageBlock(sourcePath)],
    schema: interpretedEditSchema,
  });
}

export function toOperation(edit: InterpretedEdit): ImageOperation {
  switch (edit.operation) {
    case "removeBackground":
      return { type: "removeBackground" };
    case "backgroundColor":
      return { type: "backgroundColor", color: /^#[0-9a-f]{6}$/i.test(edit.color ?? "") ? (edit.color as string) : "#ffffff" };
    case "backgroundScene":
      return { type: "backgroundScene", prompt: edit.prompt ?? edit.explanation };
    case "retouch":
      return { type: "retouch", strength: edit.strength ?? "light" };
    case "upscale":
      return { type: "upscale", factor: 2 };
    case "adjust":
      return {
        type: "adjust",
        brightness: Math.max(-0.5, Math.min(0.5, edit.brightness ?? 0)),
        contrast: Math.max(0.5, Math.min(2, edit.contrast ?? 1)),
        saturation: Math.max(0, Math.min(3, edit.saturation ?? 1)),
      };
    default:
      return { type: "aiEdit", prompt: edit.prompt ?? edit.explanation };
  }
}

async function apply(imageId: string, sourcePath: string, operation: ImageOperation): Promise<{ output: string; prompt: string | null }> {
  switch (operation.type) {
    case "removeBackground":
      return { output: await removeBackground(imageId, sourcePath), prompt: null };
    case "backgroundColor":
      return { output: await backgroundFill(imageId, sourcePath, { color: operation.color }), prompt: operation.color };
    case "backgroundImage":
      return { output: await backgroundFill(imageId, sourcePath, { imagePath: operation.imagePath }), prompt: operation.imagePath };
    case "backgroundScene": {
      const prompt = `Keep the main subject of image 0 exactly as it is (face, body, clothes, pose) and place it in this new background: ${operation.prompt}. Match lighting and perspective naturally.`;
      return { output: await runFluxEdit(imageId, sourcePath, prompt), prompt: operation.prompt };
    }
    case "aiEdit":
      return { output: await runFluxEdit(imageId, sourcePath, operation.prompt), prompt: operation.prompt };
    case "outfit": {
      const prompt = `Dress the person in image 0 in the outfit shown in image 1. Keep the person's face, hair, body shape, pose, and the background of image 0 exactly the same. ${operation.prompt}`.trim();
      return { output: await runFluxEdit(imageId, sourcePath, prompt, [operation.referencePath]), prompt };
    }
    case "retouch":
      return { output: await runFluxEdit(imageId, sourcePath, RETOUCH_PROMPTS[operation.strength]), prompt: operation.strength };
    case "upscale":
      return { output: await upscale(imageId, sourcePath, operation.factor), prompt: `${operation.factor}x` };
    case "adjust":
      return { output: await adjust(imageId, sourcePath, operation), prompt: null };
    case "instruction": {
      const interpreted = await interpretInstruction(await claudePreview(getImage(imageId)), operation.text);
      const result = await apply(imageId, sourcePath, toOperation(interpreted));
      return { output: result.output, prompt: `${operation.text} (${interpreted.explanation})` };
    }
  }
}

export async function handleImageEdit(imageId: string, operation: ImageOperation): Promise<void> {
  const image = getImage(imageId);
  updateImage(imageId, { status: "processing", error: null });
  const { output, prompt } = await apply(imageId, currentVersion(image).path, operation);
  addVersion(imageId, output, operation.type, prompt);
  recordAudit("user", "image.edited", imageId, { operation: operation.type });
}

export async function exportSocialFormat(imageId: string, formatId: SocialImageFormatId, fit: "crop" | "blur"): Promise<string> {
  const format = SOCIAL_IMAGE_FORMATS[formatId];
  const source = currentVersion(getImage(imageId)).path;
  const output = path.join(imageDir(imageId), `export-${formatId}-${fit}.jpg`);
  const { width: w, height: h } = format;
  const filter =
    fit === "crop"
      ? `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`
      : `split[a][b];[a]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},gblur=sigma=40[bg];[b]scale=${w}:${h}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2`;
  await ffmpeg(["-i", source, "-filter_complex", filter, "-frames:v", "1", "-q:v", "2", output]);
  return output;
}
