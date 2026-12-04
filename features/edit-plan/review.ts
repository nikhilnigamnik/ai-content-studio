import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { eq } from "drizzle-orm";

import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { DATA_PATHS } from "@/config/paths";
import { enqueueJob } from "@/features/jobs/service";
import { getAsset } from "@/features/media/service";
import { getPreset } from "@/features/presets/service";
import { renderOutputPath } from "@/features/render/service";
import { db } from "@/lib/db";
import { edits, type Edit } from "@/lib/db-schema";

import { createEdit, getEdit, updateEdit } from "./service";
import { tailSecFor } from "./look";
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

  const asset = getAsset(edit.assetId);
  const preset = getPreset(edit.presetId);
  const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];
  if (!preset || !format || asset.durationSec === null) throw new Error("This edit can no longer be rendered");

  const plan = rebuildTimeline({
    plan: edit.plan,
    clips,
    hookText,
    look,
    sourceDurationSec: asset.durationSec,
    tailSec: tailSecFor(clips.slice(1).map((clip) => clip.transition), preset),
    maxDurationSec: format.maxDurationSec,
  });

  updateEdit(editId, { plan, status: "rendering", error: null });
  enqueueJob("render", { editId });
}

export function regenerateEdit(editId: string, instructions: string | null): string {
  const edit = getEdit(editId);
  return createEdit({
    assetId: edit.assetId,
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
  await Promise.all([
    fs.rm(renderOutputPath(editId), { force: true }),
    fs.rm(path.join(DATA_PATHS.work, "edits", editId), { recursive: true, force: true }),
  ]);
  db.delete(edits).where(eq(edits.id, editId)).run();
}
