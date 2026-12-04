import fs from "node:fs/promises";
import path from "node:path";

import { eq } from "drizzle-orm";

import { DATA_PATHS } from "@/config/paths";
import { deleteEdit } from "@/features/edit-plan/review";
import { enqueueJob } from "@/features/jobs/service";
import { db } from "@/lib/db";
import { edits, mediaAssets } from "@/lib/db-schema";

import { getAsset, updateAsset } from "./service";
import { isUploadedCopy } from "./uploads";

const BUSY_ASSET_STATUSES = new Set(["queued", "probing", "proxying", "analyzing"]);

// Removes the library entry and everything Studio made from it. A source file is only deleted when it is a copy uploaded through Studio.
export async function deleteAsset(assetId: string): Promise<void> {
  const asset = getAsset(assetId);
  if (BUSY_ASSET_STATUSES.has(asset.status)) {
    throw new Error("This video is still being processed. Delete it when it is ready or has failed.");
  }

  const assetEdits = db.select({ id: edits.id }).from(edits).where(eq(edits.assetId, assetId)).all();
  for (const edit of assetEdits) await deleteEdit(edit.id);

  await Promise.all(
    [
      asset.proxyPath,
      asset.audioPath,
      path.join(DATA_PATHS.keyframes, assetId),
      path.join(DATA_PATHS.work, assetId),
      path.join(DATA_PATHS.work, "frames", assetId),
      isUploadedCopy(asset.sourcePath) ? asset.sourcePath : null,
    ]
      .filter((target): target is string => target !== null)
      .map((target) => fs.rm(target, { recursive: true, force: true })),
  );
  db.delete(mediaAssets).where(eq(mediaAssets.id, assetId)).run();
}

export function retryAsset(assetId: string): void {
  const asset = getAsset(assetId);
  if (asset.status !== "failed") throw new Error("Only failed videos can be retried");
  updateAsset(assetId, { status: "queued", error: null });
  enqueueJob("ingest", { assetId });
}
