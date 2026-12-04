import { Suspense } from "react";

import Link from "next/link";
import { connection } from "next/server";

import { EmptyState } from "@/components/common/empty-state";
import { PathImportForm } from "@/components/forms/path-import-form";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { ROUTES } from "@/config/routes";
import { formatAgo } from "@/lib/format";

import { importImageAction } from "../actions";
import { currentVersion, listImages } from "../service";

async function ImageGrid() {
  await connection();
  const images = listImages();
  if (images.length === 0) return <EmptyState title="No images yet" description="Paste the path of a photo or a folder of photos above to start." />;
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {images.map((image) => (
        <li key={image.id}>
          <Link href={ROUTES.imageDetail(image.id)} className="block space-y-2 rounded-lg border border-line p-2 bg-surface shadow-card transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-panel">
            {/* eslint-disable-next-line @next/next/no-img-element -- local files served by our own route */}
            <img src={ROUTES.imageFile(image.id, currentVersion(image).id)} alt={image.title} className="aspect-square w-full rounded-lg bg-subtle object-contain" />
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate">{image.title}</span>
              {image.status !== "ready" && <Badge status={image.status} />}
            </div>
            <p className="text-xs text-muted">
              {image.versions.length} version{image.versions.length === 1 ? "" : "s"} · {formatAgo(image.updatedAt)}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ImagesPage() {
  return (
    <PageContainer title="Images" description="Remove or replace backgrounds, change outfits, retouch and resize photos for every platform.">
      <PathImportForm action={importImageAction} placeholder="/Volumes/Photos/event/IMG_0042.HEIC" noun="Image" />
      <Suspense fallback={<p className="text-sm text-muted">Loading images...</p>}>
        <ImageGrid />
      </Suspense>
    </PageContainer>
  );
}
