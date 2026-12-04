"use client";

import { useState, useTransition } from "react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { StylePreset } from "@/config/presets";

import { deletePresetAction } from "../actions";
import { PresetForm } from "./preset-form";

interface PresetEditorProps {
  title: string;
  triggerLabel: string;
  triggerVariant?: "primary" | "secondary";
  presetId?: string;
  initial: Omit<StylePreset, "id">;
  lutFiles: string[];
}

export function PresetEditor({ title, triggerLabel, triggerVariant = "secondary", presetId, initial, lutFiles }: PresetEditorProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog
      title={title}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button type="button" variant={triggerVariant}>
          {triggerLabel}
        </Button>
      }
    >
      <PresetForm presetId={presetId} initial={initial} lutFiles={lutFiles} onSaved={() => setIsOpen(false)} />
    </Dialog>
  );
}

interface PresetActionsProps {
  preset: StylePreset;
  isBuiltIn: boolean;
  lutFiles: string[];
}

export function PresetActions({ preset, isBuiltIn, lutFiles }: PresetActionsProps) {
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, startDeleting] = useTransition();
  const { id } = preset;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {!isBuiltIn && (
          <PresetEditor title={`Edit ${preset.label}`} triggerLabel="Edit" presetId={id} initial={preset} lutFiles={lutFiles} />
        )}
        <PresetEditor
          title={`Duplicate ${preset.label}`}
          triggerLabel="Duplicate"
          initial={{ ...preset, label: `${preset.label} copy` }}
          lutFiles={lutFiles}
        />
        {!isBuiltIn && (
          <ConfirmDialog
            title={`Delete ${preset.label}?`}
            description="It disappears from the preset list. Edits already made with it keep working and can still be re-rendered."
            confirmLabel="Delete preset"
            onConfirm={() =>
              startDeleting(async () => {
                const result = await deletePresetAction(id);
                setError(result.success ? null : (result.error ?? "Could not delete"));
              })
            }
            trigger={
              <Button type="button" variant="secondary" disabled={isDeleting}>
                Delete
              </Button>
            }
          />
        )}
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
