"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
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

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="assetId" value={assetId} />
      <div className="flex flex-wrap gap-2">
        <Select
          name="presetId"
          ariaLabel="Style preset"
          defaultValue={presetOptions.some((option) => option.value === DEFAULT_PRESET_ID) ? DEFAULT_PRESET_ID : presetOptions[0]?.value}
          options={presetOptions}
        />
        <Select name="formatId" ariaLabel="Export format" defaultValue={EXPORT_FORMAT_IDS[0]} options={FORMAT_OPTIONS} />
        <Select
          name="musicTrackId"
          ariaLabel="Music track"
          defaultValue={musicOptions[0]?.value ?? NO_MUSIC_TRACK_VALUE}
          options={[{ value: NO_MUSIC_TRACK_VALUE, label: "No music" }, ...musicOptions]}
        />
        <Select name="quality" ariaLabel="Render quality" defaultValue="preview" options={QUALITY_OPTIONS} />
      </div>
      <textarea
        name="instructions"
        rows={2}
        placeholder="Optional notes for the editor, e.g. open on the DJ, keep the speech at the end"
        className="w-full rounded-lg border border-line-strong bg-field px-3 py-1.5 text-sm shadow-xs placeholder:text-muted outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-3 focus:ring-accent/15"
      />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Starting..." : "Create edit"}
        </Button>
        {state.error && <p className="text-sm text-danger">{state.error}</p>}
        {state.success && <p className="text-sm text-success">Edit queued.</p>}
      </div>
    </form>
  );
}
