import { z } from "zod";

import { EVENT_MAX_CLIPS, EVENT_NAME_MAX_LENGTH } from "@/config/events";
import { EXPORT_FORMAT_IDS } from "@/config/export-formats";

const eventName = z.string().trim().min(1, "Give the event a name").max(EVENT_NAME_MAX_LENGTH);
const assetIds = z.array(z.string().min(1)).max(EVENT_MAX_CLIPS, `An event can hold up to ${EVENT_MAX_CLIPS} videos`);

export const createEventSchema = z.object({
  name: eventName,
  assetIds: assetIds.min(1, "Pick at least one video"),
});

export const renameEventSchema = z.object({ eventId: z.string().min(1), name: eventName });

export const eventClipsSchema = z.object({
  eventId: z.string().min(1),
  assetIds: assetIds.min(1, "Pick at least one video"),
});

export const createPackSchema = z.object({
  eventId: z.string().min(1),
  presetId: z.string().min(1),
  musicTrackId: z.string().nullable(),
  formatIds: z.array(z.enum(EXPORT_FORMAT_IDS as [string, ...string[]])).min(1, "Choose at least one format"),
  // A calendar day, yyyy-MM-dd, read as local time
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the day of the first post"),
  instructions: z.string().trim().max(2000),
});
