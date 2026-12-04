"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { EXPORT_FORMATS, EXPORT_FORMAT_IDS } from "@/config/export-formats";
import { DEFAULT_PRESET_ID, NO_MUSIC_TRACK_VALUE, STYLE_PRESETS } from "@/config/presets";
import type { ActionResult } from "@/types/common";

import { createEditAction } from "../actions";

interface MusicOption {
  id: string;
  title: string;
}

interface NewEditFormProps {
  assetId: string;
  musicOptions: MusicOption[];
}

const INITIAL_STATE: ActionResult<string> = { success: false };
const SELECT_CLASSES = "rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-sm";

export function NewEditForm({ assetId, musicOptions }: NewEditFormProps) {
  const [state, formAction, isPending] = useActionState(createEditAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="assetId" value={assetId} />
      <div className="flex flex-wrap gap-2">
        <select name="presetId" defaultValue={DEFAULT_PRESET_ID} className={SELECT_CLASSES}>
          {STYLE_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </select>
        <select name="formatId" defaultValue={EXPORT_FORMAT_IDS[0]} className={SELECT_CLASSES}>
          {EXPORT_FORMAT_IDS.map((id) => (
            <option key={id} value={id}>
              {EXPORT_FORMATS[id].label}
            </option>
          ))}
        </select>
        <select name="musicTrackId" defaultValue={musicOptions[0]?.id ?? NO_MUSIC_TRACK_VALUE} className={SELECT_CLASSES}>
          <option value={NO_MUSIC_TRACK_VALUE}>No music</option>
          {musicOptions.map((track) => (
            <option key={track.id} value={track.id}>
              {track.title}
            </option>
          ))}
        </select>
        <select name="quality" defaultValue="preview" className={SELECT_CLASSES}>
          <option value="preview">Quick preview (720p source)</option>
          <option value="final">Final (full quality source)</option>
        </select>
      </div>
      <textarea
        name="instructions"
        rows={2}
        placeholder="Optional notes for the editor, e.g. open on the DJ, keep the speech at the end"
        className="w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm placeholder:text-neutral-600"
      />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Starting..." : "Create edit"}
        </Button>
        {state.error && <p className="text-sm text-red-400">{state.error}</p>}
        {state.success && <p className="text-sm text-emerald-400">Edit queued.</p>}
      </div>
    </form>
  );
}
