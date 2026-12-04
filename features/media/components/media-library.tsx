import { Badge } from "@/components/ui/badge";
import { NewEditForm } from "@/features/edit-plan/components/new-edit-form";
import { InsightsPanel } from "@/features/insights/components/insights-panel";
import type { MediaAsset, MusicTrack } from "@/lib/db-schema";
import { formatBytes, formatDuration } from "@/lib/format";
import type { SelectOption } from "@/types/common";

import { AssetActions } from "./asset-actions";

const BUSY_STATUSES = new Set(["queued", "probing", "proxying", "analyzing"]);

interface MediaLibraryProps {
  assets: MediaAsset[];
  musicTracks: MusicTrack[];
  presetOptions: SelectOption[];
}

export function MediaLibrary({ assets, musicTracks, presetOptions }: MediaLibraryProps) {
  if (assets.length === 0) {
    return <p className="text-sm text-neutral-500">No videos yet. Import a path or drop files into the inbox.</p>;
  }

  const musicOptions = musicTracks.map((track) => ({ value: track.id, label: track.title }));

  return (
    <ul className="space-y-3">
      {assets.map((asset) => (
        <li key={asset.id} className="space-y-3 rounded-lg border border-neutral-800 p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate font-medium">{asset.fileName}</p>
              <p className="text-xs text-neutral-500">
                {formatDuration(asset.durationSec)} · {asset.width && asset.height ? `${asset.width}x${asset.height}` : "-"} ·{" "}
                {formatBytes(asset.sizeBytes)}
                {asset.analysis &&
                  ` · ${asset.analysis.scenes.length} scenes · ${asset.analysis.transcript.segments.length} spoken lines`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Badge status={asset.status} />
            </div>
          </div>
          {asset.error && <p className="text-sm text-red-400">{asset.error}</p>}
          {asset.status === "ready" && (
            <InsightsPanel assetId={asset.id} insights={asset.insights} musicId={asset.musicId} error={asset.insightsError} />
          )}
          {asset.status === "ready" && <NewEditForm assetId={asset.id} presetOptions={presetOptions} musicOptions={musicOptions} />}
          <AssetActions
            assetId={asset.id}
            fileName={asset.fileName}
            isFailed={asset.status === "failed"}
            isBusy={BUSY_STATUSES.has(asset.status)}
          />
        </li>
      ))}
    </ul>
  );
}
