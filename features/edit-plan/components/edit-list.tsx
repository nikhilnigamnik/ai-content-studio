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
  // Event edits show the event instead of their opening clip
  eventNames?: Map<string, string>;
  emptyDescription?: string;
}

export function EditList({ edits, assets, presetLabels, eventNames, emptyDescription }: EditListProps) {
  if (edits.length === 0) {
    return <EmptyState title="No edits yet" description={emptyDescription ?? "Create one from a video once it is ready."} />;
  }

  const assetNames = new Map(assets.map((asset) => [asset.id, asset.fileName]));

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {edits.map((edit) => {
        const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];
        return (
          <li key={edit.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card">
            {edit.outputPath && (edit.status === "done" || edit.status === "failed") ? (
              <video
                src={ROUTES.renderFile(edit.id, edit.updatedAt.getTime())}
                controls
                preload="metadata"
                className="aspect-[4/5] w-full bg-black object-contain"
              />
            ) : (
              <div className="flex aspect-[4/5] w-full items-center justify-center bg-subtle text-xs text-muted">
                {edit.status === "planning" ? "Planning..." : edit.status === "rendering" ? "Rendering..." : "No video yet"}
              </div>
            )}
            <div className="space-y-1.5 p-3">
              <div className="flex items-start justify-between gap-2">
                <Link href={ROUTES.editDetail(edit.id)} className="min-w-0 truncate text-sm font-medium text-fg hover:text-accent">
                  {edit.plan?.title ?? (edit.eventId ? eventNames?.get(edit.eventId) : undefined) ?? assetNames.get(edit.assetId)}
                </Link>
                <Badge status={edit.status} />
              </div>
              <p className="truncate text-xs text-secondary" title={`${presetLabels.get(edit.presetId) ?? edit.presetId} · ${format?.label ?? edit.formatId}`}>
                {edit.eventId && eventNames?.has(edit.eventId) ? `${eventNames.get(edit.eventId)} · ` : ""}
                {presetLabels.get(edit.presetId) ?? edit.presetId} · {format?.label ?? edit.formatId}
              </p>
              <p className="text-xs text-muted">
                {edit.plan ? `${formatDuration(edit.plan.durationSec)} · ${edit.plan.clips.length} shots · ` : ""}
                {edit.quality === "final" ? "Final" : "Preview"} · {formatAgo(edit.createdAt)}
              </p>
              {edit.error && (
                <p className="line-clamp-3 text-xs text-danger" title={edit.error}>
                  {edit.error}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
