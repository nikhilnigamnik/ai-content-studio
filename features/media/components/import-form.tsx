"use client";

import { useActionState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/types/common";

import { importPathAction, scanInboxAction } from "../actions";

interface ImportFormProps {
  inboxPath: string;
}

const INITIAL_STATE: ActionResult<number> = { success: false };

export function ImportForm({ inboxPath }: ImportFormProps) {
  const [state, formAction, isImporting] = useActionState(importPathAction, INITIAL_STATE);
  const [isScanning, startScan] = useTransition();

  return (
    <div className="space-y-3">
      <form action={formAction} className="flex gap-2">
        <input
          name="path"
          placeholder="/Volumes/Footage/2026-12-03 launch night"
          className="flex-1 rounded-md border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm placeholder:text-neutral-600"
        />
        <Button type="submit" disabled={isImporting}>
          {isImporting ? "Importing..." : "Import"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={isScanning}
          onClick={() => startScan(async () => void (await scanInboxAction()))}
        >
          {isScanning ? "Scanning..." : "Scan inbox"}
        </Button>
      </form>
      <p className="text-xs text-neutral-500">
        Paste a file or folder path to use footage where it is, or drop files into{" "}
        <code className="text-neutral-400">{inboxPath}</code>. Files are never copied.
      </p>
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      {state.success && (
        <p className="text-sm text-emerald-400">
          {state.data === 0 ? "Already in the library." : `Imported ${state.data} video(s).`}
        </p>
      )}
    </div>
  );
}
