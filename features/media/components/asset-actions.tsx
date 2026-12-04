"use client";

import { useState, useTransition } from "react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";

import { deleteAssetAction, retryAssetAction } from "../actions";

interface AssetActionsProps {
  assetId: string;
  fileName: string;
  isFailed: boolean;
  isBusy: boolean;
}

export function AssetActions({ assetId, fileName, isFailed, isBusy }: AssetActionsProps) {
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
    <div className="flex flex-wrap items-center gap-2">
      {isFailed && (
        <Button type="button" variant="secondary" disabled={isPending} onClick={() => run(() => retryAssetAction(assetId))}>
          Retry
        </Button>
      )}
      <ConfirmDialog
        title={`Remove ${fileName}?`}
        description="Removes it from the library with its proxy, analysis, edits and rendered videos. The original file is not touched."
        confirmLabel="Remove video and edits"
        onConfirm={() => run(() => deleteAssetAction(assetId))}
        trigger={
          <Button type="button" variant="secondary" disabled={isPending || isBusy}>
            Remove
          </Button>
        }
      />
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
