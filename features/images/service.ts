import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { desc, eq } from "drizzle-orm";

import { CLAUDE_IMAGE_MAX_SIDE, IMAGE_EXTENSIONS } from "@/config/images";
import { DATA_PATHS } from "@/config/paths";
import { db } from "@/lib/db";
import { images, type ImageRow } from "@/lib/db-schema-platform";
import { fileExists } from "@/lib/files";
import { runCommand } from "@/lib/process";

import type { ImageVersion } from "./types";

const SIPS = "/usr/bin/sips";

export function imageDir(imageId: string): string {
  return path.join(DATA_PATHS.images, imageId);
}

export function isImageFile(filePath: string): boolean {
  return (IMAGE_EXTENSIONS as readonly string[]).includes(path.extname(filePath).toLowerCase());
}

export function listImages(): ImageRow[] {
  return db.select().from(images).orderBy(desc(images.updatedAt)).all();
}

export function getImage(id: string): ImageRow {
  const image = db.select().from(images).where(eq(images.id, id)).get();
  if (!image) throw new Error(`Image ${id} not found`);
  return image;
}

export function currentVersion(image: ImageRow): ImageVersion {
  const version = image.versions.at(-1);
  if (!version) throw new Error(`Image ${image.id} has no versions`);
  return version;
}

export function updateImage(id: string, values: Partial<Omit<ImageRow, "id" | "createdAt">>): void {
  db.update(images)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(images.id, id))
    .run();
}

export function newVersionPath(imageId: string, extension = ".png"): string {
  return path.join(imageDir(imageId), `${Date.now()}-${randomUUID().slice(0, 8)}${extension}`);
}

export function addVersion(imageId: string, filePath: string, operation: string, prompt: string | null): void {
  const image = getImage(imageId);
  const version: ImageVersion = { id: randomUUID(), path: filePath, operation, prompt, createdAt: new Date().toISOString() };
  updateImage(imageId, { versions: [...image.versions, version], status: "ready", error: null });
}

// Images are small, so they are copied in (unlike footage). Everything is stored as PNG so edits never lose quality.
export async function importImage(sourcePath: string, title?: string): Promise<string> {
  const resolved = path.resolve(sourcePath);
  if (!isImageFile(resolved)) throw new Error("Use a JPG, PNG, WebP or HEIC image");
  await fs.access(resolved);

  const id = randomUUID();
  await fs.mkdir(imageDir(id), { recursive: true });
  const target = newVersionPath(id);
  await runCommand(SIPS, ["-s", "format", "png", resolved, "--out", target]);
  db.insert(images)
    .values({
      id,
      title: title ?? path.basename(resolved, path.extname(resolved)),
      versions: [{ id: randomUUID(), path: target, operation: "original", prompt: null, createdAt: new Date().toISOString() }],
    })
    .run();
  return id;
}

function previewPath(versionId: string): string {
  return path.join(DATA_PATHS.work, "images", `${versionId}.jpg`);
}

// A small JPEG of the current version for Claude; full-size PNGs can pass Claude's 5 MB image limit
export async function claudePreview(image: ImageRow): Promise<string> {
  const version = currentVersion(image);
  const preview = previewPath(version.id);
  if (await fileExists(preview)) return preview;
  await fs.mkdir(path.dirname(preview), { recursive: true });
  await runCommand(SIPS, ["-Z", String(CLAUDE_IMAGE_MAX_SIDE), "-s", "format", "jpeg", "-s", "formatOptions", "85", version.path, "--out", preview]);
  return preview;
}

export async function revertImage(imageId: string): Promise<void> {
  const image = getImage(imageId);
  if (image.versions.length < 2) throw new Error("This is the original version");
  const removed = image.versions.at(-1);
  updateImage(imageId, { versions: image.versions.slice(0, -1) });
  if (removed) await Promise.all([fs.rm(removed.path, { force: true }), fs.rm(previewPath(removed.id), { force: true })]);
}

export async function deleteImage(imageId: string): Promise<void> {
  const image = getImage(imageId);
  await Promise.all(image.versions.map((version) => fs.rm(previewPath(version.id), { force: true })));
  await fs.rm(imageDir(imageId), { recursive: true, force: true });
  db.delete(images).where(eq(images.id, imageId)).run();
}

export async function imageSize(filePath: string): Promise<{ width: number; height: number }> {
  const { stdout } = await runCommand(SIPS, ["-g", "pixelWidth", "-g", "pixelHeight", filePath]);
  const width = Number(stdout.match(/pixelWidth: (\d+)/)?.[1]);
  const height = Number(stdout.match(/pixelHeight: (\d+)/)?.[1]);
  if (!width || !height) throw new Error(`Could not read the size of ${path.basename(filePath)}`);
  return { width, height };
}

// A file imports one image; a folder imports every image directly inside it
export async function importImagePath(inputPath: string): Promise<number> {
  const resolved = path.resolve(inputPath);
  const stat = await fs.stat(resolved).catch(() => null);
  if (!stat) throw new Error("Nothing found at that path");
  if (stat.isFile()) {
    await importImage(resolved);
    return 1;
  }
  const files = (await fs.readdir(resolved)).filter((name) => isImageFile(name) && !name.startsWith(".")).sort();
  if (files.length === 0) throw new Error("No JPG, PNG, WebP or HEIC files in that folder");
  for (const name of files) await importImage(path.join(resolved, name));
  return files.length;
}
