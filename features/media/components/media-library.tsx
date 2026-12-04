import Link from "next/link";

import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { ROUTES } from "@/config/routes";
import { NewEditForm } from "@/features/edit-plan/components/new-edit-form";
import { reanalyseAction } from "@/features/insights/actions";
import { InsightsPanel } from "@/features/insights/components/insights-panel";
import type { MediaAsset, MusicTrack } from "@/lib/db-schema";
import { formatBytes, formatDuration } from "@/lib/format";
import type { SelectOption } from "@/types/common";

import { isUploadedCopy } from "../uploads";
import { AssetActions } from "./asset-actions";

const BUSY_STATUSES = new Set(["queued", "probing", "proxying", "analyzing"]);

interface MediaLibraryProps {
  assets: MediaAsset[];
  musicTracks: MusicTrack[];
  presetOptions: SelectOption[];
  analysingAssetIds: Set<string>;
  eventNames: Map<string, string>;
}

export function MediaLibrary({ assets, musicTracks, presetOptions, analysingAssetIds, eventNames }: MediaLibraryProps) {
  if (assets.length === 0) {
    return <EmptyState title="No videos yet" description="Paste a file or folder path above, or drop files into the inbox folder." />;
  }

  const musicOptions = musicTracks.map((track) => ({ value: track.id, label: track.title }));

  return (
    <ul className="space-y-3">
      {assets.map((asset) => (
        <li key={asset.id} className="space-y-4 rounded-xl border border-line bg-surface p-4 shadow-card">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate font-medium text-fg">{asset.fileName}</p>
              <p className="text-xs text-muted">
                {formatDuration(asset.durationSec)} · {asset.width && asset.height ? `${asset.width}x${asset.height}` : "-"} ·{" "}
                {formatBytes(asset.sizeBytes)}
                {asset.analysis &&
                  ` · ${asset.analysis.scenes.length} scenes · ${asset.analysis.transcript.segments.length} spoken lines`}
              </p>
              {asset.eventId && eventNames.has(asset.eventId) && (
                <Link href={ROUTES.eventDetail(asset.eventId)} className="text-xs text-accent hover:underline">
                  Part of {eventNames.get(asset.eventId)}
                </Link>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Badge status={asset.status} />
              <AssetActions
                assetId={asset.id}
                fileName={asset.fileName}
                isFailed={asset.status === "failed"}
                isUploadedCopy={isUploadedCopy(asset.sourcePath)}
                isBusy={BUSY_STATUSES.has(asset.status)}
              />
            </div>
          </div>
          {asset.error && <p className="text-sm text-danger">{asset.error}</p>}
          {asset.status === "ready" && (
            <InsightsPanel
              insights={asset.insights}
              musicId={asset.musicId}
              error={asset.insightsError}
              isWorking={analysingAssetIds.has(asset.id)}
              analyse={reanalyseAction.bind(null, asset.id)}
            />
          )}
          {asset.status === "ready" && <NewEditForm target={{ kind: "asset", id: asset.id }} presetOptions={presetOptions} musicOptions={musicOptions} />}
        </li>
      ))}
    </ul>
  );
}
