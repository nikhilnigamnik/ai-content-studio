"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { EXPORT_FORMAT_IDS } from "@/config/export-formats";
import { NO_MUSIC_TRACK_VALUE } from "@/config/presets";
import { createEventEdit } from "@/features/events/service";
import { getAsset } from "@/features/media/service";
import { isActivePreset } from "@/features/presets/service";
import { toResult } from "@/lib/action-result";
import type { ActionResult } from "@/types/common";

import { createEdit } from "./service";

// One of assetId (a single video) or eventId (every clip of an event)
const createEditSchema = z.object({
  assetId: z.string().min(1).optional(),
  eventId: z.string().min(1).optional(),
  presetId: z.string().min(1),
  formatId: z.enum(EXPORT_FORMAT_IDS as [string, ...string[]]),
  musicTrackId: z.string(),
  quality: z.enum(["preview", "final"]),
  instructions: z.string().trim().max(2000),
});

export async function createEditAction(
  _previous: ActionResult<string>,
  formData: FormData,
): Promise<ActionResult<string>> {
  const parsed = createEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };

  const input = parsed.data;
  if (!isActivePreset(input.presetId)) return { success: false, error: "Pick a style preset" };
  const values = {
    presetId: input.presetId,
    formatId: input.formatId as (typeof EXPORT_FORMAT_IDS)[number],
    musicTrackId: input.musicTrackId === NO_MUSIC_TRACK_VALUE ? null : input.musicTrackId,
    quality: input.quality,
    instructions: input.instructions || null,
  };

  if (input.eventId) {
    const result = await toResult(() => createEventEdit({ eventId: input.eventId!, ...values }));
    refresh();
    return result;
  }
  if (!input.assetId) return { success: false, error: "Pick a video" };
  if (getAsset(input.assetId).status !== "ready") {
    return { success: false, error: "This video is still being analysed" };
  }

  const editId = createEdit({ assetId: input.assetId, ...values });
  refresh();
  return { success: true, data: editId };
}
