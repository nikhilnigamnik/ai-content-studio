import { listAssets } from "@/features/media/service";

import type { PickableClip } from "./components/clip-picker";
import { listEventNames } from "./names";

// Library videos that can be added to an event (any but failed ones, and not already in this event)
export function pickableClips(excludeEventId: string | null): PickableClip[] {
  const eventNames = listEventNames();
  return listAssets()
    .filter((asset) => asset.status !== "failed" && (excludeEventId === null || asset.eventId !== excludeEventId))
    .map((asset) => ({
      id: asset.id,
      fileName: asset.fileName,
      durationSec: asset.durationSec,
      recordedAt: asset.recordedAt,
      status: asset.status,
      eventName: asset.eventId ? (eventNames.get(asset.eventId) ?? null) : null,
    }));
}
