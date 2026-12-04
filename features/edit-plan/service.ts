import { randomUUID } from "node:crypto";

import { desc, eq } from "drizzle-orm";

import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { TARGET_DURATION_TOLERANCE } from "@/config/presets";
import { PermanentJobError } from "@/features/jobs/errors";
import { enqueueJob } from "@/features/jobs/service";
import { ensureBeatGrid, getMusicTrack } from "@/features/music/service";
import { getPreset } from "@/features/presets/service";
import { db } from "@/lib/db";
import { edits, events, type Edit } from "@/lib/db-schema";

import { requestEditPlan } from "./claude";
import { listGradeOptions } from "./look";
import { normalizePlan } from "./normalize-plan";
import { planSourceAssets } from "./sources";

export interface CreateEditInput {
  // For an event edit, any clip of the event; it is replaced by the opening shot's clip once planned
  assetId: string;
  eventId?: string | null;
  packId?: string | null;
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

function getEventName(eventId: string): string | null {
  return db.select({ name: events.name }).from(events).where(eq(events.id, eventId)).get()?.name ?? null;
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
  const assets = planSourceAssets(edit);
  const preset = getPreset(edit.presetId);
  const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];

  if (!preset) throw new PermanentJobError(`Unknown preset ${edit.presetId}`);
  if (!format) throw new PermanentJobError(`Unknown export format ${edit.formatId}`);
  const sources = assets.flatMap((asset) =>
    asset.analysis && asset.durationSec !== null
      ? [{ assetId: asset.id, fileName: asset.fileName, durationSec: asset.durationSec, recordedAt: asset.recordedAt, analysis: asset.analysis }]
      : [],
  );
  if (sources.length === 0) {
    throw new PermanentJobError(edit.eventId ? "None of this event's videos are ready yet" : `${assets[0]?.fileName ?? "The video"} has not been analysed yet`);
  }
  const eventName = edit.eventId ? getEventName(edit.eventId) : null;

  updateEdit(editId, { status: "planning", error: null });

  const track = edit.musicTrackId ? getMusicTrack(edit.musicTrackId) : null;
  const beatGrid = track ? await ensureBeatGrid(track) : null;
  const music =
    track && beatGrid && track.durationSec !== null
      ? { title: track.title, durationSec: track.durationSec, beatGrid }
      : null;

  const gradeOptions = await listGradeOptions();
  const draft = await requestEditPlan({
    sources,
    eventName,
    preset,
    format,
    music,
    instructions: edit.instructions,
    gradeOptions,
  });

  const plan = normalizePlan({
    draft,
    // Only event edits record each clip's video; single-video edits keep using edit.assetId
    sources: sources.map(({ assetId, durationSec }) => (edit.eventId ? { assetId, durationSec } : { durationSec })),
    preset,
    maxDurationSec: Math.min(format.maxDurationSec, preset.targetDurationSec * TARGET_DURATION_TOLERANCE),
    musicBeats: beatGrid?.beats ?? null,
    musicDurationSec: music?.durationSec ?? null,
    gradeOptions,
  });

  // An event edit's own asset is the clip it opens with
  updateEdit(editId, { plan, status: "rendering", assetId: plan.clips[0].assetId ?? edit.assetId });
  enqueueJob("render", { editId });
}
