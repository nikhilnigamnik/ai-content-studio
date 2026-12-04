import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { and, eq, inArray } from "drizzle-orm";

import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { DATA_PATHS } from "@/config/paths";
import { enqueueJob } from "@/features/jobs/service";
import { getPreset } from "@/features/presets/service";
import { renderOutputPath } from "@/features/render/service";
import { db } from "@/lib/db";
import { edits, type Edit } from "@/lib/db-schema";
import { posts, thumbnails } from "@/lib/db-schema-platform";

import { createEdit, getEdit, updateEdit } from "./service";
import { tailSecFor } from "./look";
import { clipAssetId, usedAssets } from "./sources";
import { rebuildTimeline, type ManualClip, type ManualLook } from "./timeline";

const BUSY_STATUSES = new Set<Edit["status"]>(["planning", "rendering"]);

function assertIdle(edit: Edit): void {
  if (BUSY_STATUSES.has(edit.status)) {
    throw new Error("This edit is still being planned or rendered. Try again when it finishes.");
  }
}

export function saveManualPlan(editId: string, clips: ManualClip[], hookText: string | null, look: ManualLook): void {
  const edit = getEdit(editId);
  assertIdle(edit);
  if (!edit.plan) throw new Error("This edit has no plan to change");

  const preset = getPreset(edit.presetId);
  const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];
  // Shots can be moved, trimmed and removed, but only point at videos the edit already uses
  const durations = new Map(usedAssets(edit).map((asset) => [asset.id, asset.durationSec]));
  const unknownClip = clips.find((clip) => !durations.get(clipAssetId(edit, clip)));
  if (!preset || !format || unknownClip) throw new Error("This edit can no longer be rendered");

  const plan = rebuildTimeline({
    plan: edit.plan,
    clips,
    hookText,
    look,
    sourceDurationOf: (clip) => durations.get(clipAssetId(edit, clip)) ?? 0,
    tailSec: tailSecFor(clips.slice(1).map((clip) => clip.transition), preset),
    maxDurationSec: format.maxDurationSec,
  });

  updateEdit(editId, { plan, status: "rendering", error: null, assetId: clipAssetId(edit, plan.clips[0]) });
  enqueueJob("render", { editId });
}

export function regenerateEdit(editId: string, instructions: string | null): string {
  const edit = getEdit(editId);
  return createEdit({
    assetId: edit.assetId,
    eventId: edit.eventId,
    presetId: edit.presetId,
    formatId: edit.formatId as ExportFormatId,
    musicTrackId: edit.musicTrackId,
    quality: edit.quality,
    instructions: instructions ?? edit.instructions,
  });
}

export function renderFinalVersion(editId: string): string {
  const edit = getEdit(editId);
  if (!edit.plan) throw new Error("This edit has no plan to render");

  const id = randomUUID();
  db.insert(edits)
    .values({
      id,
      assetId: edit.assetId,
      eventId: edit.eventId,
      presetId: edit.presetId,
      formatId: edit.formatId,
      musicTrackId: edit.musicTrackId,
      quality: "final",
      instructions: edit.instructions,
      status: "rendering",
      plan: edit.plan,
    })
    .run();
  enqueueJob("render", { editId: id });
  return id;
}

export async function deleteEdit(editId: string): Promise<void> {
  const edit = getEdit(editId);
  assertIdle(edit);
  // Thumbnail rows go with the edit (cascade), but their image files would stay behind
  const thumbnailPaths = db.select({ path: thumbnails.path }).from(thumbnails).where(eq(thumbnails.editId, editId)).all();
  await Promise.all([
    fs.rm(renderOutputPath(editId), { force: true }),
    fs.rm(path.join(DATA_PATHS.work, "edits", editId), { recursive: true, force: true }),
    fs.rm(path.join(DATA_PATHS.thumbnails, "frames", editId), { recursive: true, force: true }),
    ...thumbnailPaths.map((thumbnail) => fs.rm(thumbnail.path, { force: true })),
  ]);
  // Unsent drafts have nothing left to post; published and scheduled posts stay as history
  db.delete(posts).where(and(eq(posts.editId, editId), inArray(posts.status, ["draft", "failed"]))).run();
  db.delete(edits).where(eq(edits.id, editId)).run();
}
