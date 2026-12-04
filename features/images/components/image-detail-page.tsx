import { Suspense } from "react";

import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ActionButton } from "@/components/common/action-button";
import { AutoRefresh } from "@/components/common/auto-refresh";
import { ROUTES } from "@/config/routes";
import { PublishPanel } from "@/features/publishing/components/publish-panel";
import { getSettings } from "@/features/settings/service";
import { formatAgo } from "@/lib/format";

import { deleteImageAction, revertImageAction } from "../actions";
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
      <AutoRefresh isActive={isBusy} />
      <header>
        <h1 className="text-xl font-semibold">{image.title}</h1>
        <p className="text-sm text-neutral-500">
          {version.operation === "original" ? "Original" : `Latest: ${version.operation}`} · {formatAgo(image.updatedAt)}
        </p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- local files served by our own route */}
          <img src={ROUTES.imageFile(image.id, version.id)} alt={image.title} className="max-h-[70vh] w-full rounded bg-[repeating-conic-gradient(#262626_0_25%,#171717_0_50%)] bg-[length:24px_24px] object-contain" />
          {image.error && <p className="text-sm text-red-400">{image.error}</p>}
          <ol className="flex gap-2 overflow-x-auto">
            {image.versions.map((item, index) => (
              <li key={item.id} className="w-24 shrink-0 space-y-1 text-xs text-neutral-500" title={item.prompt ?? item.operation}>
                {/* eslint-disable-next-line @next/next/no-img-element -- local files served by our own route */}
                <img src={ROUTES.imageFile(image.id, item.id)} alt={`Version ${index + 1}`} className={`aspect-square w-24 rounded object-cover ${item.id === version.id ? "ring-2 ring-white" : ""}`} />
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
        <ImageTools imageId={image.id} isBusy={isBusy} brandColor={getSettings("brandKit").primaryColor} />
      </div>
      <PublishPanel source={{ kind: "image", id: image.id }} />
    </div>
  );
}

export function ImageDetailPage({ params }: ImageDetailPageProps) {
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      <Link href={ROUTES.images} className="text-sm text-neutral-400 hover:text-neutral-200">
        Back to images
      </Link>
      <Suspense fallback={<p className="text-sm text-neutral-500">Loading image...</p>}>
        <ImageDetail params={params} />
      </Suspense>
    </main>
  );
}
