import { randomUUID } from "node:crypto";

import { startOfDay } from "date-fns";
import { asc, desc, eq } from "drizzle-orm";

import { PACK_FORMATS } from "@/config/events";
import type { ExportFormatId } from "@/config/export-formats";
import { recordAudit } from "@/features/audit/service";
import { getEdit, updateEdit } from "@/features/edit-plan/service";
import { getRunningJobProgress } from "@/features/jobs/service";
import { generatePostCopy } from "@/features/publishing/copy";
import { createDraftPost, listPostsForSource } from "@/features/publishing/service";
import { handleThumbnails, listThumbnails } from "@/features/thumbnails/service";
import { db } from "@/lib/db";
import { edits, eventPacks, type Edit, type EventPack } from "@/lib/db-schema";
import type { Post } from "@/lib/db-schema-platform";

import { orderedPackFormats, proposedPostTime } from "./schedule";
import { createEventEdit, getEvent } from "./service";

export interface CreatePackInput {
  eventId: string;
  presetId: string;
  musicTrackId: string | null;
  formatIds: ExportFormatId[];
  instructions: string | null;
  startDate: Date;
}

export function createPack(input: CreatePackInput): string {
  const event = getEvent(input.eventId);
  const formatIds = orderedPackFormats(input.formatIds);
  if (formatIds.length === 0) throw new Error("Choose at least one format");

  const id = randomUUID();
  db.insert(eventPacks)
    .values({
      id,
      eventId: event.id,
      presetId: input.presetId,
      musicTrackId: input.musicTrackId,
      formatIds,
      instructions: input.instructions,
      startDate: startOfDay(input.startDate),
    })
    .run();
  // Pack edits render at final quality straight away, since they are made to be posted
  for (const formatId of formatIds) {
    createEventEdit({
      eventId: event.id,
      presetId: input.presetId,
      formatId,
      musicTrackId: input.musicTrackId,
      quality: "final",
      instructions: input.instructions,
      packId: id,
    });
  }
  recordAudit("user", "event.pack_created", id, { event: event.name, formats: formatIds });
  return id;
}

export function getPack(id: string): EventPack {
  const pack = db.select().from(eventPacks).where(eq(eventPacks.id, id)).get();
  if (!pack) throw new Error(`Event pack ${id} not found`);
  return pack;
}

export function listPacks(eventId: string): EventPack[] {
  return db.select().from(eventPacks).where(eq(eventPacks.eventId, eventId)).orderBy(desc(eventPacks.createdAt)).all();
}

function packEdits(packId: string): Edit[] {
  return db.select().from(edits).where(eq(edits.packId, packId)).orderBy(asc(edits.createdAt)).all();
}

// Runs after each pack edit finishes rendering. Safe to repeat: a re-render keeps the
// thumbnails and posts made the first time.
export async function handlePackStep(editId: string): Promise<void> {
  const edit = getEdit(editId);
  if (!edit.packId || edit.status !== "done" || !edit.outputPath) return;
  const pack = getPack(edit.packId);
  const formats = orderedPackFormats(pack.formatIds);
  const slot = formats.indexOf(edit.formatId as ExportFormatId);
  const platform = PACK_FORMATS.find((entry) => entry.formatId === edit.formatId)?.platform;
  if (slot < 0 || !platform) return;

  if (listThumbnails(editId).length === 0) await handleThumbnails(editId);
  if (listPostsForSource({ kind: "edit", id: editId }).some((post) => post.platform === platform)) return;

  const copies = await generatePostCopy({ kind: "edit", id: editId }, [platform], pack.instructions ?? "");
  // Thumbnails are listed newest first; Claude's first choice was made first
  const thumbnail = listThumbnails(editId).at(-1);
  const postId = createDraftPost({ kind: "edit", id: editId }, platform, copies[platform], {
    thumbnailId: platform === "threads" ? null : (thumbnail?.id ?? null),
    scheduledAt: proposedPostTime(pack.startDate, slot),
  });
  recordAudit("ai", "event.pack_draft", postId, { pack: pack.id, platform });
}

export function markPackStepFailed(editId: string, error: string): void {
  updateEdit(editId, { error: `The video is ready, but its posts could not be prepared: ${error}` });
}

export type PackItemStage = "planning" | "rendering" | "preparing" | "ready" | "failed";

export interface PackItem {
  formatId: ExportFormatId;
  edit: Edit;
  stage: PackItemStage;
  progress: number | null;
  posts: Post[];
  thumbnailCount: number;
}

export function packItems(pack: EventPack): PackItem[] {
  return packEdits(pack.id).map((edit) => {
    const posts = listPostsForSource({ kind: "edit", id: edit.id });
    const stage: PackItemStage =
      edit.status === "failed"
        ? "failed"
        : edit.status === "planning"
          ? "planning"
          : edit.status === "rendering"
            ? "rendering"
            : posts.length > 0
              ? "ready"
              : edit.error
                ? "failed"
                : "preparing";
    return {
      formatId: edit.formatId as ExportFormatId,
      edit,
      stage,
      progress: stage === "rendering" ? getRunningJobProgress("render", "editId", edit.id) : null,
      posts,
      thumbnailCount: listThumbnails(edit.id).length,
    };
  });
}
