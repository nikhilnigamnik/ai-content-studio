"use client";

import { useState, useTransition } from "react";

import { ReloadIcon, TrashIcon } from "@radix-ui/react-icons";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { IconButton } from "@/components/ui/icon-button";

import { deleteAssetAction, retryAssetAction } from "../actions";

interface AssetActionsProps {
  assetId: string;
  fileName: string;
  isFailed: boolean;
  isBusy: boolean;
  isUploadedCopy: boolean;
}

export function AssetActions({ assetId, fileName, isFailed, isBusy, isUploadedCopy }: AssetActionsProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<{ success: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.success) setError(result.error ?? "Something went wrong");
    });
  }

  return (
    <div className="flex items-center gap-1.5">
      {isFailed && (
        <IconButton label="Retry" disabled={isPending} onClick={() => run(() => retryAssetAction(assetId))}>
          <ReloadIcon className="size-3.5" />
        </IconButton>
      )}
      <ConfirmDialog
        title={`Remove ${fileName}?`}
        description={`Removes it from the library with its proxy, analysis, edits and rendered videos. ${
          isUploadedCopy ? "The copy uploaded to Studio is deleted too; the file on your computer is not touched." : "The original file is not touched."
        }`}
        confirmLabel="Remove video and edits"
        onConfirm={() => run(() => deleteAssetAction(assetId))}
        trigger={
          <IconButton label="Remove video" tone="danger" disabled={isPending || isBusy}>
            <TrashIcon className="size-3.5" />
          </IconButton>
        }
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
