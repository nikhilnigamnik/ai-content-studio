import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { DATA_PATHS } from "@/config/paths";
import { MIN_FREE_DISK_BYTES } from "@/config/storage";
import { fileExists, freeDiskBytes } from "@/lib/files";
import { formatBytes } from "@/lib/format";

import { UPLOAD_ID_PATTERN, uploadMetaSchema, type StartUploadInput, type UploadMeta } from "./schema";
import { importMediaFile } from "./service";

export class UploadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "UploadError";
  }
}

export interface UploadState {
  uploadId: string;
  receivedBytes: number;
  size: number;
  assetId: string | null;
}

// The same file picked again gets the same id, so an interrupted upload resumes where it stopped
export function uploadIdFor(input: StartUploadInput): string {
  return createHash("sha256").update(`${input.fileName}\n${input.size}\n${input.lastModified}`).digest("hex").slice(0, 32);
}

// Keeps letters, digits, spaces, dots, dashes and underscores so the name is safe on disk
export function safeFileName(fileName: string): string {
  const base = path.basename(fileName).normalize("NFC");
  const cleaned = base.replace(/[^\p{L}\p{N} ._-]+/gu, "_").replace(/^\.+/, "").trim();
  return cleaned || "upload";
}

function paths(uploadId: string) {
  if (!UPLOAD_ID_PATTERN.test(uploadId)) throw new UploadError("Unknown upload", 404);
  return {
    part: path.join(DATA_PATHS.uploads, `${uploadId}.part`),
    meta: path.join(DATA_PATHS.uploads, `${uploadId}.json`),
  };
}

async function receivedBytes(partPath: string): Promise<number> {
  const stat = await fs.stat(partPath).catch(() => null);
  return stat?.size ?? 0;
}

async function readMeta(uploadId: string): Promise<UploadMeta> {
  if (!UPLOAD_ID_PATTERN.test(uploadId)) throw new UploadError("Unknown upload", 404);
  const raw = await fs.readFile(path.join(DATA_PATHS.uploads, `${uploadId}.json`), "utf8").catch(() => null);
  if (!raw) throw new UploadError("Unknown upload", 404);
  return uploadMetaSchema.parse(JSON.parse(raw));
}

async function assertRoomFor(remainingBytes: number): Promise<void> {
  const free = await freeDiskBytes(DATA_PATHS.root);
  if (free - remainingBytes >= MIN_FREE_DISK_BYTES) return;
  throw new UploadError(
    `Not enough disk space: this upload needs ${formatBytes(remainingBytes)} more and ${formatBytes(MIN_FREE_DISK_BYTES)} must stay free (${formatBytes(free)} free now).`,
    507,
  );
}

// Picks uploaded/name.mov, or name-2.mov if that already exists
async function uploadedPathFor(fileName: string): Promise<string> {
  const safe = safeFileName(fileName);
  const extension = path.extname(safe);
  const stem = safe.slice(0, safe.length - extension.length);
  for (let attempt = 1; ; attempt += 1) {
    const candidate = path.join(DATA_PATHS.uploaded, attempt === 1 ? safe : `${stem}-${attempt}${extension}`);
    if (!(await fileExists(candidate))) return candidate;
  }
}

export async function startUpload(input: StartUploadInput): Promise<UploadState> {
  const uploadId = uploadIdFor(input);
  const files = paths(uploadId);
  await fs.mkdir(DATA_PATHS.uploads, { recursive: true });
  const received = await receivedBytes(files.part);
  await assertRoomFor(input.size - received);
  const meta: UploadMeta = { ...input, uploadId };
  await fs.writeFile(files.meta, JSON.stringify(meta));
  // Every byte arrived last time but the move into the inbox did not happen
  const assetId = received >= input.size ? await finishUpload(meta) : null;
  return { uploadId, receivedBytes: received, size: input.size, assetId };
}

export async function appendChunk(uploadId: string, offset: number, chunk: Uint8Array): Promise<UploadState> {
  const meta = await readMeta(uploadId);
  const files = paths(uploadId);
  const received = await receivedBytes(files.part);
  // A retried chunk that already landed, or a gap: the client continues from what is on disk
  if (offset !== received) return { uploadId, receivedBytes: received, size: meta.size, assetId: null };
  if (received + chunk.byteLength > meta.size) throw new UploadError("Chunk goes past the end of the file", 400);

  await assertRoomFor(meta.size - received);
  await fs.appendFile(files.part, chunk);
  const total = received + chunk.byteLength;
  if (total < meta.size) return { uploadId, receivedBytes: total, size: meta.size, assetId: null };
  return { uploadId, receivedBytes: total, size: meta.size, assetId: await finishUpload(meta) };
}

// Moves the finished file into Studio's uploaded folder and imports it straight away
async function finishUpload(meta: UploadMeta): Promise<string> {
  const files = paths(meta.uploadId);
  await fs.mkdir(DATA_PATHS.uploaded, { recursive: true });
  const finalPath = await uploadedPathFor(meta.fileName);
  await fs.rename(files.part, finalPath);
  await fs.utimes(finalPath, new Date(), new Date(meta.lastModified));
  await fs.rm(files.meta, { force: true });
  const { assetId } = await importMediaFile(finalPath);
  return assetId;
}

// Uploads nobody resumed for a while are deleted so they do not fill the disk
export async function removeStaleUploads(maxAgeMs: number, now = Date.now()): Promise<number> {
  const names = await fs.readdir(DATA_PATHS.uploads).catch(() => []);
  let removed = 0;
  for (const name of names) {
    const filePath = path.join(DATA_PATHS.uploads, name);
    const stat = await fs.stat(filePath).catch(() => null);
    if (!stat || now - stat.mtimeMs < maxAgeMs) continue;
    await fs.rm(filePath, { force: true });
    removed += 1;
  }
  return removed;
}

// A copy made by upload belongs to Studio, so removing the video from the library deletes it too
export function isUploadedCopy(sourcePath: string): boolean {
  return sourcePath.startsWith(`${DATA_PATHS.uploaded}${path.sep}`);
}

export async function cancelUpload(uploadId: string): Promise<void> {
  const files = paths(uploadId);
  await Promise.all([fs.rm(files.part, { force: true }), fs.rm(files.meta, { force: true })]);
}
