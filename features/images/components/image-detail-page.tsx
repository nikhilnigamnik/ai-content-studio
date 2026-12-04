import { Suspense } from "react";

import { notFound } from "next/navigation";
import { connection } from "next/server";

import { LoadingState } from "@/components/common/loading-state";
import { BackLink } from "@/components/layout/back-link";
import { PAGE_CLASSES } from "@/components/layout/page-container";
import { ActionButton } from "@/components/common/action-button";
import { AutoRefresh } from "@/components/common/auto-refresh";
import { ROUTES } from "@/config/routes";
import { InsightsPanel } from "@/features/insights/components/insights-panel";
import { PublishPanel } from "@/features/publishing/components/publish-panel";
import { getSettings } from "@/features/settings/service";
import { formatAgo } from "@/lib/format";

import { analyseImageAction, deleteImageAction, revertImageAction } from "../actions";
import { currentVersion, getImage } from "../service";
import { ImageTools } from "./image-tools";

interface ImageDetailPageProps {
  params: Promise<{ id: string }>;
}

function loadImage(id: string) {
  try {
    return getImage(id);
  } catch {
    notFound();
  }
}

async function ImageDetail({ params }: ImageDetailPageProps) {
  await connection();
  const { id } = await params;
  const image = loadImage(id);
  const version = currentVersion(image);
  const isBusy = image.status === "processing";

  return (
    <div className="space-y-8">
      <AutoRefresh isActive={isBusy || image.isAnalysing} />
      <header className="border-b border-line pb-6">
        <h1 className="text-2xl font-semibold tracking-tight">{image.title}</h1>
        <p className="mt-1.5 text-sm text-muted">
          {version.operation === "original" ? "Original" : `Latest: ${version.operation}`} · {formatAgo(image.updatedAt)}
        </p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- local files served by our own route */}
          <img src={ROUTES.imageFile(image.id, version.id)} alt={image.title} className="max-h-[70vh] w-full rounded-xl border border-line bg-[repeating-conic-gradient(var(--color-surface-hover)_0_25%,var(--color-surface)_0_50%)] bg-[length:20px_20px] object-contain" />
          {image.error && <p className="text-sm text-danger">{image.error}</p>}
          <p className="text-xs font-medium text-muted">Versions</p>
          <ol className="flex gap-3 overflow-x-auto p-1">
            {image.versions.map((item, index) => (
              <li key={item.id} className="w-24 shrink-0 space-y-1 text-xs text-muted" title={item.prompt ?? item.operation}>
                {/* eslint-disable-next-line @next/next/no-img-element -- local files served by our own route */}
                <img src={ROUTES.imageFile(image.id, item.id)} alt={`Version ${index + 1}`} className={`aspect-square w-24 rounded-lg border border-line bg-[repeating-conic-gradient(var(--color-surface-hover)_0_25%,var(--color-surface)_0_50%)] bg-[length:20px_20px] object-cover ${item.id === version.id ? "ring-2 ring-accent ring-offset-2" : ""}`} />
                <p className="truncate">{item.operation}</p>
              </li>
            ))}
          </ol>
          <div className="flex gap-2">
            {image.versions.length > 1 && <ActionButton label="Undo last edit" isDisabled={isBusy} action={revertImageAction.bind(null, image.id)} />}
            <ActionButton
              label="Delete image"
              variant="danger"
              action={deleteImageAction.bind(null, image.id)}
              confirm={{ title: "Delete this image?", description: "All versions Studio made are deleted. Your original file is not touched.", confirmLabel: "Delete" }}
            />
          </div>
        </div>
        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <InsightsPanel
            insights={image.insights}
            error={image.insightsError}
            isWorking={image.isAnalysing}
            isDefaultOpen={Boolean(image.insights)}
            analyse={analyseImageAction.bind(null, image.id)}
          />
          <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
            <ImageTools imageId={image.id} isBusy={isBusy} brandColor={getSettings("brandKit").primaryColor} />
          </div>
        </div>
      </div>
      <PublishPanel source={{ kind: "image", id: image.id }} />
    </div>
  );
}

export function ImageDetailPage({ params }: ImageDetailPageProps) {
  return (
    <main className={PAGE_CLASSES}>
      <BackLink href={ROUTES.images} label="Back to images" />
      <Suspense fallback={<LoadingState label="Loading image" />}>
        <ImageDetail params={params} />
      </Suspense>
    </main>
  );
}
