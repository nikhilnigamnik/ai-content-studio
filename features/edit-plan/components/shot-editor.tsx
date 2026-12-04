"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/format";

import { saveShotsAction } from "../review-actions";
import type { ResolvedClip } from "../schema";
import type { ManualClip } from "../timeline";
import { ShotRow } from "./shot-row";

interface ShotEditorProps {
  editId: string;
  assetId: string;
  clips: ResolvedClip[];
  hookText: string | null;
  isBusy: boolean;
}

function toManual(clips: ResolvedClip[]): ManualClip[] {
  return clips.map(({ sourceStart, duration, focusX, reason }) => ({ sourceStart, duration, focusX, reason }));
}

export function ShotEditor({ editId, assetId, clips: initialClips, hookText: initialHook, isBusy }: ShotEditorProps) {
  const [clips, setClips] = useState(() => toManual(initialClips));
  const [hookText, setHookText] = useState(initialHook ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const isDisabled = isBusy || isSaving;

  const outStarts = clips.reduce<number[]>(
    (starts, clip, index) => [...starts, index === 0 ? 0 : starts[index - 1] + clips[index - 1].duration],
    [],
  );
  const total = clips.reduce((sum, clip) => sum + clip.duration, 0);

  function update(index: number, clip: ManualClip) {
    setClips((current) => current.map((item, itemIndex) => (itemIndex === index ? clip : item)));
  }

  function move(index: number, direction: -1 | 1) {
    setClips((current) => {
      const next = [...current];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return next;
    });
  }

  function save() {
    setError(null);
    startSaving(async () => {
      const result = await saveShotsAction({ editId, clips, hookText: hookText || null });
      if (!result.success) setError(result.error ?? "Could not save");
    });
  }

  return (
    <div className="space-y-3">
      <label className="block text-xs text-muted">
        Hook text (first 2.5 seconds)
        <input
          value={hookText}
          maxLength={80}
          disabled={isDisabled}
          placeholder="None"
          onChange={(event) => setHookText(event.target.value)}
          className="mt-1 block w-full rounded-lg border border-line-strong bg-field px-3 py-1.5 text-sm text-fg shadow-xs outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-3 focus:ring-accent/15"
        />
      </label>
      <ul className="space-y-2">
        {clips.map((clip, index) => (
          <ShotRow
            key={`${index}-${clip.sourceStart}`}
            assetId={assetId}
            clip={clip}
            index={index}
            outStart={outStarts[index]}
            isFirst={index === 0}
            isLast={index === clips.length - 1}
            isDisabled={isDisabled}
            onChange={(next) => update(index, next)}
            onMove={(direction) => move(index, direction)}
            onRemove={() => setClips((current) => current.filter((_, itemIndex) => itemIndex !== index))}
          />
        ))}
      </ul>
      <div className="flex items-center gap-3">
        <Button type="button" disabled={isDisabled || clips.length === 0} onClick={save}>
          {isSaving ? "Saving..." : "Save and re-render"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={isDisabled}
          onClick={() => {
            setClips(toManual(initialClips));
            setHookText(initialHook ?? "");
          }}
        >
          Reset
        </Button>
        <p className="text-xs text-muted">
          {clips.length} shots · {formatDuration(total)} · manual changes are not snapped to the beat
        </p>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
