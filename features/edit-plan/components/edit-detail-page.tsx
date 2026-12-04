import { Suspense } from "react";

import { notFound } from "next/navigation";
import { connection } from "next/server";

import { BackLink } from "@/components/layout/back-link";
import { PAGE_CLASSES } from "@/components/layout/page-container";
import { AutoRefresh } from "@/components/common/auto-refresh";
import { Badge } from "@/components/ui/badge";
import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { ROUTES } from "@/config/routes";
import { getAsset } from "@/features/media/service";
import { getPreset } from "@/features/presets/service";
import { PublishPanel } from "@/features/publishing/components/publish-panel";
import { ThumbnailPanel } from "@/features/thumbnails/components/thumbnail-panel";
import { formatAgo, formatDuration } from "@/lib/format";

import { getEdit } from "../service";
import { EditActions } from "./edit-actions";
import { ShotEditor } from "./shot-editor";

interface EditDetailPageProps {
  params: Promise<{ id: string }>;
}

function loadEdit(id: string) {
  try {
    return getEdit(id);
  } catch {
    notFound();
  }
}

async function EditDetail({ params }: EditDetailPageProps) {
  await connection();
  const { id } = await params;
  const edit = loadEdit(id);
  const asset = getAsset(edit.assetId);
  const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];
  const isBusy = edit.status === "planning" || edit.status === "rendering";
  const isPortrait = format ? format.height > format.width : false;

  return (
    <div className="space-y-8">
      <AutoRefresh isActive={isBusy} />
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{edit.plan?.title ?? asset.fileName}</h1>
          <p className="text-sm text-muted">
            {asset.fileName} · {getPreset(edit.presetId)?.label ?? edit.presetId} · {format?.label ?? edit.formatId} ·{" "}
            {edit.quality} · {formatAgo(edit.createdAt)}
          </p>
        </div>
        <Badge status={edit.status} />
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,380px)_1fr]">
        <div className="space-y-4">
          {edit.outputPath && !isBusy ? (
            <video
              key={edit.updatedAt.getTime()}
              src={ROUTES.renderFile(edit.id, edit.updatedAt.getTime())}
              controls
              className={`w-full rounded-lg bg-black ${isPortrait ? "max-h-[70vh]" : ""}`}
            />
          ) : (
            <div className="flex aspect-[9/16] w-full items-center justify-center rounded-lg bg-subtle text-sm text-muted">
              {isBusy ? `${edit.status === "planning" ? "Planning" : "Rendering"}...` : "No video"}
            </div>
          )}
          {edit.plan && (
            <p className="text-sm text-secondary">
              {formatDuration(edit.plan.durationSec)} · {edit.plan.summary}
            </p>
          )}
          {edit.error && <p className="text-sm text-danger">{edit.error}</p>}
          <EditActions
            editId={edit.id}
            instructions={edit.instructions}
            isFinal={edit.quality === "final"}
            hasPlan={edit.plan !== null}
            isBusy={isBusy}
          />
        </div>

        <section className="space-y-3">
          <h2 className="text-sm font-medium text-fg">Shots</h2>
          {edit.plan ? (
            <ShotEditor
              key={edit.updatedAt.getTime()}
              editId={edit.id}
              assetId={edit.assetId}
              clips={edit.plan.clips}
              hookText={edit.plan.hookText}
              isBusy={isBusy}
            />
          ) : (
            <p className="text-sm text-muted">The shot list appears once Claude has planned the edit.</p>
          )}
        </section>
      </div>

      {edit.outputPath && !isBusy && edit.quality === "final" && (
        <>
          <ThumbnailPanel editId={edit.id} isPortrait={isPortrait} />
          <PublishPanel source={{ kind: "edit", id: edit.id }} />
        </>
      )}
      {edit.outputPath && !isBusy && edit.quality !== "final" && (
        <p className="text-sm text-muted">Render final quality to make thumbnails and publish this edit.</p>
      )}
    </div>
  );
}

export function EditDetailPage({ params }: EditDetailPageProps) {
  return (
    <main className={PAGE_CLASSES}>
      <BackLink href={ROUTES.home} label="Back to library" />
      <Suspense fallback={<p className="text-sm text-muted">Loading edit...</p>}>
        <EditDetail params={params} />
      </Suspense>
    </main>
  );
}
