import { Suspense } from "react";

import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { LoadingState } from "@/components/common/loading-state";
import { BackLink } from "@/components/layout/back-link";
import { PAGE_CLASSES } from "@/components/layout/page-container";
import { AutoRefresh } from "@/components/common/auto-refresh";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { ROUTES } from "@/config/routes";
import { getRunningJobProgress } from "@/features/jobs/service";
import { getEvent } from "@/features/events/service";
import { getPreset } from "@/features/presets/service";
import { PublishPanel } from "@/features/publishing/components/publish-panel";
import { ThumbnailPanel } from "@/features/thumbnails/components/thumbnail-panel";
import { formatAgo, formatDuration } from "@/lib/format";

import { listGradeOptions, resolveLook } from "../look";
import { getEdit } from "../service";
import { usedAssets } from "../sources";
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
  const assets = usedAssets(edit);
  const event = edit.eventId ? getEvent(edit.eventId) : null;
  const sourceLabel = event ? `${event.name} (${assets.length} ${assets.length === 1 ? "clip" : "clips"})` : (assets[0]?.fileName ?? "Missing video");
  const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];
  const isBusy = edit.status === "planning" || edit.status === "rendering";
  const isPortrait = format ? format.height > format.width : false;
  const preset = getPreset(edit.presetId);
  const renderProgress = edit.status === "rendering" ? getRunningJobProgress("render", "editId", edit.id) : null;
  const look = edit.plan && preset ? resolveLook(edit.plan, preset) : null;
  const gradeOptions = await listGradeOptions();

  return (
    <div className="space-y-8">
      <AutoRefresh isActive={isBusy} />
      <BackLink href={event ? ROUTES.eventDetail(event.id) : ROUTES.home} label={event ? "Back to event" : "Back to library"} />
      <header className="flex items-start justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{edit.plan?.title ?? sourceLabel}</h1>
          <p className="mt-1.5 text-sm text-muted">
            {event ? (
              <Link href={ROUTES.eventDetail(event.id)} className="text-accent hover:underline">
                {sourceLabel}
              </Link>
            ) : (
              sourceLabel
            )}{" "}
            · {preset?.label ?? edit.presetId} · {format?.label ?? edit.formatId} ·{" "}
            {edit.quality} · {formatAgo(edit.createdAt)}
          </p>
        </div>
        <Badge status={edit.status} />
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,360px)_1fr]">
        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          {edit.outputPath && !isBusy ? (
            <video
              key={edit.updatedAt.getTime()}
              src={ROUTES.renderFile(edit.id, edit.updatedAt.getTime())}
              controls
              className={`w-full rounded-lg bg-black ${isPortrait ? "max-h-[70vh]" : ""}`}
            />
          ) : (
            <div className="flex aspect-[9/16] w-full flex-col items-center justify-center gap-3 rounded-lg bg-subtle px-8 text-sm text-muted">
              <span>
                {isBusy ? `${edit.status === "planning" ? "Planning" : "Rendering"}` : "No video"}
                {renderProgress !== null ? ` ${Math.round(renderProgress * 100)}%` : isBusy ? "..." : ""}
              </span>
              {renderProgress !== null && <ProgressBar value={renderProgress} label="Render progress" />}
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
          <h2 className="text-base font-semibold tracking-tight text-fg">Shots</h2>
          {edit.plan ? (
            <ShotEditor
              key={edit.updatedAt.getTime()}
              editId={edit.id}
              assetId={edit.assetId}
              sourceNames={event ? Object.fromEntries(assets.map((asset) => [asset.id, asset.fileName])) : undefined}
              clips={edit.plan.clips}
              hookText={edit.plan.hookText}
              look={{ gradeLut: look?.lutFile ?? null, captionStyle: look?.captionStyle ?? "none" }}
              transitions={look?.transitions ?? []}
              gradeOptions={gradeOptions}
              isBusy={isBusy}
            />
          ) : (
            <EmptyState title="No shots yet" description="The shot list appears once Claude has planned the edit." />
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
        <p className="rounded-lg border border-accent/20 bg-accent-soft px-4 py-3 text-sm text-secondary">
          This is a preview. Render final quality to make thumbnails and publish this edit.
        </p>
      )}
    </div>
  );
}

export function EditDetailPage({ params }: EditDetailPageProps) {
  return (
    <main className={PAGE_CLASSES}>
      <Suspense fallback={<LoadingState label="Loading edit" />}>
        <EditDetail params={params} />
      </Suspense>
    </main>
  );
}
