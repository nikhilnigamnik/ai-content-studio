"use client";

import { useState, useTransition } from "react";

import { useRouter } from "next/navigation";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/config/routes";

import { deleteEditAction, regenerateAction, renderFinalAction } from "../review-actions";

interface EditActionsProps {
  editId: string;
  instructions: string | null;
  isFinal: boolean;
  hasPlan: boolean;
  isBusy: boolean;
}

export function EditActions({ editId, instructions, isFinal, hasPlan, isBusy }: EditActionsProps) {
  const router = useRouter();
  const [notes, setNotes] = useState(instructions ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<{ success: boolean; data?: string; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.success) {
        setError(result.error ?? "Something went wrong");
        return;
      }
      if (result.data) router.push(ROUTES.editDetail(result.data));
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <textarea
          value={notes}
          rows={3}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Notes for the next version, e.g. more crowd shots, end on the logo"
          className="w-full rounded-lg border border-line-strong bg-field px-3 py-1.5 text-sm shadow-xs placeholder:text-muted outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-3 focus:ring-accent/15"
        />
        <Button type="button" disabled={isPending} onClick={() => run(() => regenerateAction({ editId, instructions: notes }))}>
          Regenerate with Claude
        </Button>
        <p className="text-xs text-muted">Creates a new version. This one is kept.</p>
      </div>
      {!isFinal && hasPlan && (
        <div className="space-y-1">
          <Button type="button" variant="secondary" disabled={isPending || isBusy} onClick={() => run(() => renderFinalAction(editId))}>
            Render final quality
          </Button>
          <p className="text-xs text-muted">Same shots, rendered from the original footage.</p>
        </div>
      )}
      <ConfirmDialog
        title="Delete this edit?"
        description="The edit and its rendered video are removed. Other versions and the source footage are kept."
        confirmLabel="Delete edit and video"
        onConfirm={() => run(() => deleteEditAction(editId))}
        trigger={
          <Button type="button" variant="secondary" disabled={isBusy || isPending}>
            Delete
          </Button>
        }
      />
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
