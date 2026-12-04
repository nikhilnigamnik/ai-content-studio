import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { asc, desc, eq, inArray, sql } from "drizzle-orm";

import { VIDEO_EXTENSIONS } from "@/config/media";
import { DATA_PATHS } from "@/config/paths";
import { enqueueJob } from "@/features/jobs/service";
import { db } from "@/lib/db";
import { mediaAssets, type MediaAsset } from "@/lib/db-schema";

// Files modified this recently are probably still being copied into the inbox
const STILL_COPYING_MS = 10_000;

export function isVideoFile(filePath: string): boolean {
  const extension = path.extname(filePath).toLowerCase();
  return (VIDEO_EXTENSIONS as readonly string[]).includes(extension);
}

export async function listFilesRecursive(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries
      .filter((entry) => !entry.name.startsWith("."))
      .map((entry) => {
        const fullPath = path.join(dir, entry.name);
        return entry.isDirectory() ? listFilesRecursive(fullPath) : Promise.resolve([fullPath]);
      }),
  );
  return nested.flat();
}

export interface ImportResult {
  assetId: string;
  isNew: boolean;
}

export async function importMediaFile(filePath: string): Promise<ImportResult> {
  const sourcePath = path.resolve(filePath);
  const existing = db.select().from(mediaAssets).where(eq(mediaAssets.sourcePath, sourcePath)).get();
  if (existing) return { assetId: existing.id, isNew: false };

  const stat = await fs.stat(sourcePath);
  const id = randomUUID();
  db.insert(mediaAssets)
    .values({ id, sourcePath, fileName: path.basename(sourcePath), sizeBytes: stat.size })
    .run();
  enqueueJob("ingest", { assetId: id });
  return { assetId: id, isNew: true };
}

export async function scanInbox(): Promise<number> {
  await fs.mkdir(DATA_PATHS.inbox, { recursive: true });
  const files = (await listFilesRecursive(DATA_PATHS.inbox)).filter(isVideoFile);
  let imported = 0;

  for (const file of files) {
    const stat = await fs.stat(file);
    if (Date.now() - stat.mtimeMs < STILL_COPYING_MS) continue;
    const result = await importMediaFile(file);
    if (result.isNew) imported += 1;
  }
  return imported;
}

export function getAsset(id: string): MediaAsset {
  const asset = db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).get();
  if (!asset) throw new Error(`Media asset ${id} not found`);
  return asset;
}

export function listAssets(): MediaAsset[] {
  return db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt)).all();
}

export function updateAsset(
  id: string,
  values: Partial<Omit<MediaAsset, "id" | "createdAt" | "updatedAt">>,
): void {
  db.update(mediaAssets)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(mediaAssets.id, id))
    .run();
}

export function getAssets(ids: string[]): MediaAsset[] {
  if (ids.length === 0) return [];
  return db.select().from(mediaAssets).where(inArray(mediaAssets.id, ids)).all();
}

// In the order they were filmed; videos without a recording time sort by import time
export function listEventAssets(eventId: string): MediaAsset[] {
  return db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.eventId, eventId))
    .orderBy(asc(sql`coalesce(${mediaAssets.recordedAt}, ${mediaAssets.createdAt})`), asc(mediaAssets.fileName))
    .all();
}
