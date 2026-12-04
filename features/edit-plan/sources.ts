import { getAsset, getAssets, listEventAssets } from "@/features/media/service";
import type { Edit, MediaAsset } from "@/lib/db-schema";

import type { ResolvedClip } from "./schema";

type EditRef = Pick<Edit, "assetId" | "eventId" | "plan">;

export function clipAssetId(edit: Pick<Edit, "assetId">, clip: Pick<ResolvedClip, "assetId">): string {
  return clip.assetId ?? edit.assetId;
}

export function isReadyToPlan(asset: MediaAsset): boolean {
  return asset.status === "ready" && asset.analysis !== null && asset.durationSec !== null;
}

// Videos Claude plans from: every analysed clip of the event, or the edit's one video
export function planSourceAssets(edit: EditRef): MediaAsset[] {
  if (!edit.eventId) return [getAsset(edit.assetId)];
  return listEventAssets(edit.eventId).filter(isReadyToPlan);
}

// Videos the planned edit actually uses, in order of first use
export function usedAssets(edit: EditRef): MediaAsset[] {
  const ids = [...new Set((edit.plan?.clips ?? []).map((clip) => clipAssetId(edit, clip)))];
  if (ids.length === 0) ids.push(edit.assetId);
  const byId = new Map(getAssets(ids).map((asset) => [asset.id, asset]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
