import { connection } from "next/server";

import { ActionButton } from "@/components/common/action-button";
import { Section } from "@/components/layout/section";
import { ROUTES } from "@/config/routes";

import { deleteThumbnailAction, enhanceThumbnailAction, generateThumbnailsAction } from "../actions";
import { listThumbnails } from "../service";
import { HeadlineEditor } from "./headline-editor";

interface ThumbnailPanelProps {
  editId: string;
  isPortrait: boolean;
}

export async function ThumbnailPanel({ editId, isPortrait }: ThumbnailPanelProps) {
  await connection();
  const thumbnails = listThumbnails(editId);
  return (
    <Section
      title="Thumbnails"
      actions={<ActionButton label={thumbnails.length > 0 ? "Make more options" : "Make thumbnails"} action={generateThumbnailsAction.bind(null, editId)} successMessage="Queued. Options appear in a minute." />}
    >
      {thumbnails.length === 0 && <p className="text-sm text-neutral-500">Claude picks the strongest frames, writes headlines, and applies your brand kit.</p>}
      <div className={`grid gap-4 ${isPortrait ? "grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
        {thumbnails.map((thumbnail) => (
          <figure key={thumbnail.id} className="space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- local files served by our own route */}
            <img src={ROUTES.thumbnailFile(thumbnail.id)} alt={thumbnail.headline} className="w-full rounded border border-neutral-800" />
            <figcaption className="space-y-2 text-xs text-neutral-500">
              <HeadlineEditor thumbnailId={thumbnail.id} headline={thumbnail.headline} />
              <div className="flex flex-wrap gap-2">
                {!thumbnail.isEnhanced && <ActionButton label="Enhance with AI" action={enhanceThumbnailAction.bind(null, thumbnail.id)} successMessage="Queued" />}
                {thumbnail.isEnhanced && <span className="text-emerald-400">AI enhanced</span>}
                <ActionButton label="Delete" variant="danger" action={deleteThumbnailAction.bind(null, thumbnail.id)} />
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}
