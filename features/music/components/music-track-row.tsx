"use client";

import { useTransition } from "react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/config/routes";

import { removeMusicTrackAction } from "../actions";

interface MusicTrackRowProps {
  id: string;
  title: string;
  details: string;
  error: string | null;
}

export function MusicTrackRow({ id, title, details, error }: MusicTrackRowProps) {
  const [isRemoving, startRemoving] = useTransition();

  return (
    <li className="space-y-2 rounded-lg border border-neutral-800 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="text-xs text-neutral-500">{details}</p>
        </div>
        <ConfirmDialog
          title={`Remove ${title}?`}
          description="It is removed from the music library. The file stays where it is, and edits that used it render without music."
          confirmLabel="Remove track"
          onConfirm={() => startRemoving(async () => void (await removeMusicTrackAction(id)))}
          trigger={
            <Button type="button" variant="secondary" disabled={isRemoving}>
              Remove
            </Button>
          }
        />
      </div>
      <audio src={ROUTES.musicFile(id)} controls preload="none" className="h-8 w-full" />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </li>
  );
}
