import { randomUUID } from "node:crypto";

import { desc, eq } from "drizzle-orm";

import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { TARGET_DURATION_TOLERANCE } from "@/config/presets";
import { PermanentJobError } from "@/features/jobs/errors";
import { enqueueJob } from "@/features/jobs/service";
import { getAsset } from "@/features/media/service";
import { ensureBeatGrid, getMusicTrack } from "@/features/music/service";
import { getPreset } from "@/features/presets/service";
import { db } from "@/lib/db";
import { edits, type Edit } from "@/lib/db-schema";

import { requestEditPlan } from "./claude";
import { listGradeOptions } from "./look";
import { normalizePlan } from "./normalize-plan";

export interface CreateEditInput {
  assetId: string;
  presetId: string;
  formatId: ExportFormatId;
  musicTrackId: string | null;
  quality: "preview" | "final";
  instructions: string | null;
}

export function createEdit(input: CreateEditInput): string {
  const id = randomUUID();
  db.insert(edits).values({ id, ...input }).run();
  enqueueJob("plan", { editId: id });
  return id;
}

export function getEdit(id: string): Edit {
  const edit = db.select().from(edits).where(eq(edits.id, id)).get();
  if (!edit) throw new Error(`Edit ${id} not found`);
  return edit;
}

export function listEdits(): Edit[] {
  return db.select().from(edits).orderBy(desc(edits.createdAt)).all();
}

export function updateEdit(id: string, values: Partial<Omit<Edit, "id" | "createdAt" | "updatedAt">>): void {
  db.update(edits)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(edits.id, id))
    .run();
}

export async function handlePlan(editId: string): Promise<void> {
  const edit = getEdit(editId);
  const asset = getAsset(edit.assetId);
  const preset = getPreset(edit.presetId);
  const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];

  if (!preset) throw new PermanentJobError(`Unknown preset ${edit.presetId}`);
  if (!format) throw new PermanentJobError(`Unknown export format ${edit.formatId}`);
  if (!asset.analysis || asset.durationSec === null) {
    throw new PermanentJobError(`${asset.fileName} has not been analysed yet`);
  }

  updateEdit(editId, { status: "planning", error: null });

  const track = edit.musicTrackId ? getMusicTrack(edit.musicTrackId) : null;
  const beatGrid = track ? await ensureBeatGrid(track) : null;
  const music =
    track && beatGrid && track.durationSec !== null
      ? { title: track.title, durationSec: track.durationSec, beatGrid }
      : null;

  const gradeOptions = await listGradeOptions();
  const draft = await requestEditPlan({
    fileName: asset.fileName,
    durationSec: asset.durationSec,
    analysis: asset.analysis,
    preset,
    format,
    music,
    instructions: edit.instructions,
    gradeOptions,
  });

  const plan = normalizePlan({
    draft,
    sourceDurationSec: asset.durationSec,
    preset,
    maxDurationSec: Math.min(format.maxDurationSec, preset.targetDurationSec * TARGET_DURATION_TOLERANCE),
    musicBeats: beatGrid?.beats ?? null,
    musicDurationSec: music?.durationSec ?? null,
    gradeOptions,
  });

  updateEdit(editId, { plan, status: "rendering" });
  enqueueJob("render", { editId });
}
