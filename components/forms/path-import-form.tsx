"use client";

import { useActionState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/types/common";

interface PathImportFormProps {
  action: (previous: ActionResult<number>, formData: FormData) => Promise<ActionResult<number>>;
  placeholder: string;
  noun: string;
  children?: ReactNode;
}

const INITIAL_STATE: ActionResult<number> = { success: false };

export function PathImportForm({ action, placeholder, noun, children }: PathImportFormProps) {
  const [state, formAction, isImporting] = useActionState(action, INITIAL_STATE);

  return (
    <div className="space-y-2">
      <form action={formAction} className="flex gap-2">
        <input
          name="path"
          aria-label={`${noun} file or folder path`}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-md border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm text-neutral-100 placeholder:text-neutral-600"
        />
        <Button type="submit" disabled={isImporting}>
          {isImporting ? "Importing..." : "Import"}
        </Button>
        {children}
      </form>
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      {state.success && (
        <p className="text-sm text-emerald-400">
          {state.data === 0 ? "Already in the library." : `Imported ${state.data} ${noun.toLowerCase()} file(s).`}
        </p>
      )}
    </div>
  );
}
