import { randomUUID } from "node:crypto";

import { desc, eq, inArray } from "drizzle-orm";

import { EVENT_MAX_CLIPS } from "@/config/events";
import type { ExportFormatId } from "@/config/export-formats";
import { deleteEdit } from "@/features/edit-plan/review";
import { createEdit } from "@/features/edit-plan/service";
import { isReadyToPlan } from "@/features/edit-plan/sources";
import { listEventAssets } from "@/features/media/service";
import { db } from "@/lib/db";
import { edits, events, mediaAssets, type Edit, type MediaAsset, type StudioEvent } from "@/lib/db-schema";

export interface EventSummary {
  event: StudioEvent;
  clips: MediaAsset[];
  readyCount: number;
  totalSec: number;
  editCount: number;
}

export function getEvent(id: string): StudioEvent {
  const event = db.select().from(events).where(eq(events.id, id)).get();
  if (!event) throw new Error(`Event ${id} not found`);
  return event;
}

function summarise(event: StudioEvent, editCount: number): EventSummary {
  const clips = listEventAssets(event.id);
  return {
    event,
    clips,
    readyCount: clips.filter(isReadyToPlan).length,
    totalSec: clips.reduce((sum, clip) => sum + (clip.durationSec ?? 0), 0),
    editCount,
  };
}

export function listEvents(): EventSummary[] {
  const rows = db.select().from(events).orderBy(desc(events.createdAt)).all();
  const eventEdits = db.select({ eventId: edits.eventId }).from(edits).all();
  return rows.map((event) => summarise(event, eventEdits.filter((edit) => edit.eventId === event.id).length));
}

export function getEventSummary(id: string): EventSummary {
  return summarise(getEvent(id), listEventEdits(id).length);
}

export function listEventEdits(eventId: string): Edit[] {
  return db.select().from(edits).where(eq(edits.eventId, eventId)).orderBy(desc(edits.createdAt)).all();
}

function assignClips(eventId: string, assetIds: string[]): void {
  const unique = [...new Set(assetIds)];
  if (unique.length === 0) return;
  const found = db.select({ id: mediaAssets.id }).from(mediaAssets).where(inArray(mediaAssets.id, unique)).all();
  if (found.length !== unique.length) throw new Error("Some of these videos are no longer in the library");
  const existing = new Set(listEventAssets(eventId).map((asset) => asset.id));
  const adding = unique.filter((id) => !existing.has(id)).length;
  if (existing.size + adding > EVENT_MAX_CLIPS) throw new Error(`An event can hold up to ${EVENT_MAX_CLIPS} videos`);
  // A video belongs to one event at a time, so adding it here moves it from any other
  db.update(mediaAssets).set({ eventId, updatedAt: new Date() }).where(inArray(mediaAssets.id, unique)).run();
}

export function createEvent(name: string, assetIds: string[]): string {
  if (assetIds.length > EVENT_MAX_CLIPS) throw new Error(`An event can hold up to ${EVENT_MAX_CLIPS} videos`);
  const id = randomUUID();
  db.transaction(() => {
    db.insert(events).values({ id, name }).run();
    assignClips(id, assetIds);
  });
  return id;
}

export function renameEvent(id: string, name: string): void {
  getEvent(id);
  db.update(events).set({ name, updatedAt: new Date() }).where(eq(events.id, id)).run();
}

export function addClips(eventId: string, assetIds: string[]): void {
  getEvent(eventId);
  assignClips(eventId, assetIds);
}

// The video stays in the library; edits already cut from it keep working
export function removeClip(eventId: string, assetId: string): void {
  db.update(mediaAssets).set({ eventId: null, updatedAt: new Date() }).where(eq(mediaAssets.id, assetId)).run();
  db.update(events).set({ updatedAt: new Date() }).where(eq(events.id, eventId)).run();
}

// Removes the event's edits and their videos; the source videos stay in the library
export async function deleteEvent(id: string): Promise<void> {
  getEvent(id);
  for (const edit of listEventEdits(id)) await deleteEdit(edit.id);
  db.delete(events).where(eq(events.id, id)).run();
}

export interface CreateEventEditInput {
  eventId: string;
  presetId: string;
  formatId: ExportFormatId;
  musicTrackId: string | null;
  quality: "preview" | "final";
  instructions: string | null;
  packId?: string | null;
}

export function createEventEdit(input: CreateEventEditInput): string {
  const firstReady = listEventAssets(input.eventId).find(isReadyToPlan);
  if (!firstReady) throw new Error("Add a video that has finished analysing first");
  return createEdit({ ...input, assetId: firstReady.id });
}
