import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { ROUTES } from "@/config/routes";
import type { Edit, MediaAsset } from "@/lib/db-schema";
import { formatAgo, formatDuration } from "@/lib/format";

interface EditListProps {
  edits: Edit[];
  assets: MediaAsset[];
  presetLabels: Map<string, string>;
}

export function EditList({ edits, assets, presetLabels }: EditListProps) {
  if (edits.length === 0) {
    return <p className="text-sm text-neutral-500">No edits yet. Create one from a ready video.</p>;
  }

  const assetNames = new Map(assets.map((asset) => [asset.id, asset.fileName]));

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {edits.map((edit) => {
        const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];
        return (
          <li key={edit.id} className="space-y-2 rounded-lg border border-neutral-800 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link href={ROUTES.editDetail(edit.id)} className="block truncate text-sm font-medium hover:underline">
                  {edit.plan?.title ?? assetNames.get(edit.assetId)}
                </Link>
                <p className="text-xs text-neutral-500">
                  {presetLabels.get(edit.presetId) ?? edit.presetId} · {format?.label ?? edit.formatId} ·{" "}
                  {edit.quality} · {formatAgo(edit.createdAt)}
                </p>
              </div>
              <Badge status={edit.status} />
            </div>
            {edit.outputPath && (edit.status === "done" || edit.status === "failed") && (
              <video
                src={ROUTES.renderFile(edit.id, edit.updatedAt.getTime())}
                controls
                preload="metadata"
                className="max-h-96 w-full rounded bg-black"
              />
            )}
            {edit.plan && (
              <p className="text-xs text-neutral-400">
                {formatDuration(edit.plan.durationSec)} · {edit.plan.clips.length} shots · {edit.plan.summary}
              </p>
            )}
            {edit.error && <p className="line-clamp-4 text-xs text-red-400" title={edit.error}>{edit.error}</p>}
          </li>
        );
      })}
    </ul>
  );
}
