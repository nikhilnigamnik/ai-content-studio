"use client";

import { format } from "date-fns";

import { Checkbox } from "@/components/ui/checkbox";
import { formatDuration } from "@/lib/format";

export interface PickableClip {
  id: string;
  fileName: string;
  durationSec: number | null;
  recordedAt: Date | null;
  status: string;
  // Set when the video already belongs to another event; picking it moves it here
  eventName: string | null;
}

interface ClipPickerProps {
  clips: PickableClip[];
  selected: Set<string>;
  isDisabled?: boolean;
  onChange: (selected: Set<string>) => void;
}

export function ClipPicker({ clips, selected, isDisabled, onChange }: ClipPickerProps) {
  if (clips.length === 0) return <p className="text-sm text-muted">No other videos in the library. Import them on the Library page first.</p>;

  function toggle(id: string, isChecked: boolean) {
    const next = new Set(selected);
    if (isChecked) next.add(id);
    else next.delete(id);
    onChange(next);
  }

  const allSelected = clips.every((clip) => selected.has(clip.id));

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={isDisabled}
        className="text-xs font-medium text-accent hover:underline disabled:opacity-50"
        onClick={() => onChange(allSelected ? new Set() : new Set(clips.map((clip) => clip.id)))}
      >
        {allSelected ? "Clear all" : `Select all ${clips.length}`}
      </button>
      <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-surface">
        {clips.map((clip) => (
          <li key={clip.id} className="flex items-center justify-between gap-3 px-3 py-2">
            <Checkbox
              id={`clip-${clip.id}`}
              label={clip.fileName}
              isChecked={selected.has(clip.id)}
              isDisabled={isDisabled}
              onCheckedChange={(isChecked) => toggle(clip.id, isChecked)}
            />
            <span className="shrink-0 text-xs text-muted">
              {clip.recordedAt ? `${format(clip.recordedAt, "d MMM HH:mm")} · ` : ""}
              {formatDuration(clip.durationSec)}
              {clip.status !== "ready" && ` · ${clip.status}`}
              {clip.eventName && ` · in ${clip.eventName}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
