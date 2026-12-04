import Link from "next/link";

import { EmptyState } from "@/components/common/empty-state";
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
    return <EmptyState title="No edits yet" description="Create one from a video once it is ready." />;
  }

  const assetNames = new Map(assets.map((asset) => [asset.id, asset.fileName]));

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {edits.map((edit) => {
        const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];
        return (
          <li key={edit.id} className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3 shadow-card">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link href={ROUTES.editDetail(edit.id)} className="block truncate text-sm font-medium hover:underline">
                  {edit.plan?.title ?? assetNames.get(edit.assetId)}
                </Link>
                <p className="text-xs text-muted">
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
                className="aspect-[4/5] w-full rounded-lg bg-black object-contain"
              />
            )}
            {edit.plan && (
              <p className="line-clamp-2 text-xs text-muted" title={edit.plan.summary}>
                {formatDuration(edit.plan.durationSec)} · {edit.plan.clips.length} shots · {edit.plan.summary}
              </p>
            )}
            {edit.error && <p className="line-clamp-4 text-xs text-danger" title={edit.error}>{edit.error}</p>}
          </li>
        );
      })}
    </ul>
  );
}
