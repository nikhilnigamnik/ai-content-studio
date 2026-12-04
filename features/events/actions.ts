"use server";

import { isBefore, parse, startOfToday } from "date-fns";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { ExportFormatId } from "@/config/export-formats";
import { ROUTES } from "@/config/routes";
import { isActivePreset } from "@/features/presets/service";
import { toResult } from "@/lib/action-result";
import type { ActionResult } from "@/types/common";

import { createPack } from "./pack";
import { createEventSchema, createPackSchema, eventClipsSchema, renameEventSchema } from "./schema";
import { addClips, createEvent, deleteEvent, removeClip, renameEvent } from "./service";

const idSchema = z.string().min(1);

export async function createEventAction(input: z.input<typeof createEventSchema>): Promise<ActionResult<string>> {
  const parsed = createEventSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const result = await toResult(() => createEvent(parsed.data.name, parsed.data.assetIds));
  if (result.success && result.data) redirect(ROUTES.eventDetail(result.data));
  return result;
}

export async function renameEventAction(input: z.input<typeof renameEventSchema>): Promise<ActionResult> {
  const parsed = renameEventSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const result = await toResult(() => renameEvent(parsed.data.eventId, parsed.data.name));
  refresh();
  return { success: result.success, error: result.error };
}

export async function addClipsAction(input: z.input<typeof eventClipsSchema>): Promise<ActionResult> {
  const parsed = eventClipsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const result = await toResult(() => addClips(parsed.data.eventId, parsed.data.assetIds));
  refresh();
  return { success: result.success, error: result.error };
}

export async function removeClipAction(eventId: string, assetId: string): Promise<ActionResult> {
  const result = await toResult(() => removeClip(idSchema.parse(eventId), idSchema.parse(assetId)));
  refresh();
  return { success: result.success, error: result.error };
}

export async function deleteEventAction(eventId: string): Promise<ActionResult> {
  const result = await toResult(() => deleteEvent(idSchema.parse(eventId)));
  if (result.success) redirect(ROUTES.events);
  return { success: false, error: result.error };
}

export async function createPackAction(input: z.input<typeof createPackSchema>): Promise<ActionResult<string>> {
  const parsed = createPackSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const { startDate: day, ...values } = parsed.data;
  if (!isActivePreset(values.presetId)) return { success: false, error: "Pick a style preset" };
  const startDate = parse(day, "yyyy-MM-dd", new Date());
  if (!Number.isFinite(startDate.getTime()) || isBefore(startDate, startOfToday())) {
    return { success: false, error: "The first post day must be today or later" };
  }
  const result = await toResult(() =>
    createPack({
      ...values,
      formatIds: values.formatIds as ExportFormatId[],
      instructions: values.instructions || null,
      startDate,
    }),
  );
  refresh();
  return result;
}
