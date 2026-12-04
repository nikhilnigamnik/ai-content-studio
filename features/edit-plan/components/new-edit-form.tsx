"use client";

import { useActionState } from "react";

import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EXPORT_FORMATS, EXPORT_FORMAT_IDS } from "@/config/export-formats";
import { DEFAULT_PRESET_ID, NO_MUSIC_TRACK_VALUE } from "@/config/presets";
import type { ActionResult, SelectOption } from "@/types/common";

import { createEditAction } from "../actions";

interface NewEditFormProps {
  assetId: string;
  presetOptions: SelectOption[];
  musicOptions: SelectOption[];
}

const INITIAL_STATE: ActionResult<string> = { success: false };
const FORMAT_OPTIONS = EXPORT_FORMAT_IDS.map((id) => ({ value: id, label: EXPORT_FORMATS[id].label }));
const QUALITY_OPTIONS = [
  { value: "preview", label: "Quick preview (720p source)" },
  { value: "final", label: "Final (full quality source)" },
];

export function NewEditForm({ assetId, presetOptions, musicOptions }: NewEditFormProps) {
  const [state, formAction, isPending] = useActionState(createEditAction, INITIAL_STATE);
  const fieldId = (name: string) => `${assetId}-${name}`;

  return (
    <form action={formAction} className="space-y-4 rounded-lg border border-line bg-subtle p-4">
      <input type="hidden" name="assetId" value={assetId} />
      <p className="text-sm font-medium text-fg">New edit</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Style" htmlFor={fieldId("preset")}>
          <Select
            id={fieldId("preset")}
            name="presetId"
            ariaLabel="Style preset"
            defaultValue={presetOptions.some((option) => option.value === DEFAULT_PRESET_ID) ? DEFAULT_PRESET_ID : presetOptions[0]?.value}
            options={presetOptions}
          />
        </FormField>
        <FormField label="Format" htmlFor={fieldId("format")}>
          <Select id={fieldId("format")} name="formatId" ariaLabel="Export format" defaultValue={EXPORT_FORMAT_IDS[0]} options={FORMAT_OPTIONS} />
        </FormField>
        <FormField label="Music" htmlFor={fieldId("music")}>
          <Select
            id={fieldId("music")}
            name="musicTrackId"
            ariaLabel="Music track"
            defaultValue={musicOptions[0]?.value ?? NO_MUSIC_TRACK_VALUE}
            options={[{ value: NO_MUSIC_TRACK_VALUE, label: "No music" }, ...musicOptions]}
          />
        </FormField>
        <FormField label="Quality" htmlFor={fieldId("quality")}>
          <Select id={fieldId("quality")} name="quality" ariaLabel="Render quality" defaultValue="preview" options={QUALITY_OPTIONS} />
        </FormField>
        <FormField label="Notes for the editor (optional)" htmlFor={fieldId("notes")} className="sm:col-span-2">
          <Textarea id={fieldId("notes")} name="instructions" rows={2} placeholder="Open on the DJ, keep the speech at the end" />
        </FormField>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Starting..." : "Create edit"}
        </Button>
        {state.error && <p className="text-sm text-danger">{state.error}</p>}
        {state.success && <p className="text-sm text-success">Edit queued. It appears under Edits.</p>}
      </div>
    </form>
  );
}
