import { addDays, set, startOfDay } from "date-fns";

import { PACK_DAYS_BETWEEN_POSTS, PACK_FORMATS, PACK_POST_HOUR, PACK_POST_MINUTE } from "@/config/events";
import type { ExportFormatId } from "@/config/export-formats";

// Pack formats in posting order, so the proposed week always runs in the same sequence
export function orderedPackFormats(formatIds: string[]): ExportFormatId[] {
  return PACK_FORMATS.map((entry) => entry.formatId).filter((formatId) => formatIds.includes(formatId));
}

export function proposedPostTime(startDate: Date, slot: number): Date {
  return set(addDays(startOfDay(startDate), slot * PACK_DAYS_BETWEEN_POSTS), {
    hours: PACK_POST_HOUR,
    minutes: PACK_POST_MINUTE,
    seconds: 0,
    milliseconds: 0,
  });
}
