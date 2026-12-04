import { Badge } from "@/components/ui/badge";
import { NewEditForm } from "@/features/edit-plan/components/new-edit-form";
import type { MediaAsset, MusicTrack } from "@/lib/db-schema";
import { formatBytes, formatDuration } from "@/lib/format";

interface MediaLibraryProps {
  assets: MediaAsset[];
  musicTracks: MusicTrack[];
}

export function MediaLibrary({ assets, musicTracks }: MediaLibraryProps) {
  if (assets.length === 0) {
    return <p className="text-sm text-neutral-500">No videos yet. Import a path or drop files into the inbox.</p>;
  }

  const musicOptions = musicTracks.map((track) => ({ id: track.id, title: track.title }));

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
            <Badge status={asset.status} />
          </div>
          {asset.error && <p className="text-sm text-red-400">{asset.error}</p>}
          {asset.status === "ready" && <NewEditForm assetId={asset.id} musicOptions={musicOptions} />}
        </li>
      ))}
    </ul>
  );
}
