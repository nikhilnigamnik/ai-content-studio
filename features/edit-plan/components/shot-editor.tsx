"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { CAPTION_STYLE_IDS, CAPTION_STYLE_OPTIONS, NO_LUT_VALUE, type CaptionStyleId, type TransitionId } from "@/config/presets";
import { formatDuration } from "@/lib/format";

import { saveShotsAction } from "../review-actions";
import type { ResolvedClip } from "../schema";
import type { ManualClip, ManualLook } from "../timeline";
import { ShotRow } from "./shot-row";

interface ShotEditorProps {
  editId: string;
  // The edit's own video; event edits name each shot's video in the clip instead
  assetId: string;
  // File name per video, shown on each shot of an event edit
  sourceNames?: Record<string, string>;
  clips: ResolvedClip[];
  hookText: string | null;
  // Resolved on the server: the plan's look, or the preset's for older plans
  look: ManualLook;
  transitions: TransitionId[];
  gradeOptions: string[];
  isBusy: boolean;
}

function toManual(clips: ResolvedClip[], transitions: TransitionId[]): ManualClip[] {
  return clips.map(({ assetId, sourceStart, duration, focusX, reason }, index) => ({
    ...(assetId ? { assetId } : {}),
    sourceStart,
    duration,
    focusX,
    reason,
    transition: transitions[index] ?? "cut",
  }));
}

function gradeLabel(fileName: string): string {
  return fileName.replace(/\.cube$/, "").replace(/[-_]+/g, " ");
}

export function ShotEditor(props: ShotEditorProps) {
  const { editId, assetId, sourceNames, clips: initialClips, hookText: initialHook, look: initialLook, transitions, gradeOptions, isBusy } = props;
  const [clips, setClips] = useState(() => toManual(initialClips, transitions));
  const [hookText, setHookText] = useState(initialHook ?? "");
  const [look, setLook] = useState(initialLook);
  const gradeSelectOptions = [
    { value: NO_LUT_VALUE, label: "No grade" },
    ...gradeOptions.map((fileName) => ({ value: fileName, label: gradeLabel(fileName) })),
  ];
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
      const result = await saveShotsAction({ editId, clips, hookText: hookText || null, look });
      if (!result.success) setError(result.error ?? "Could not save");
    });
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 text-xs text-muted">
          <p>Colour grade</p>
          <Select
            ariaLabel="Colour grade"
            options={gradeSelectOptions}
            value={look.gradeLut ?? NO_LUT_VALUE}
            isDisabled={isDisabled}
            onValueChange={(value) => setLook((current) => ({ ...current, gradeLut: value === NO_LUT_VALUE ? null : value }))}
          />
        </div>
        <div className="space-y-1 text-xs text-muted">
          <p>Captions</p>
          <Select
            ariaLabel="Caption style"
            options={CAPTION_STYLE_OPTIONS}
            value={look.captionStyle}
            isDisabled={isDisabled}
            onValueChange={(value) => {
              const captionStyle: CaptionStyleId | undefined = CAPTION_STYLE_IDS.find((id) => id === value);
              if (captionStyle) setLook((current) => ({ ...current, captionStyle }));
            }}
          />
        </div>
      </div>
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
            key={`${index}-${clip.assetId ?? ""}-${clip.sourceStart}`}
            assetId={clip.assetId ?? assetId}
            sourceName={clip.assetId ? sourceNames?.[clip.assetId] : undefined}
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
      <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface/95 px-3 py-2.5 shadow-float backdrop-blur">
        <Button type="button" disabled={isDisabled || clips.length === 0} onClick={save}>
          {isSaving ? "Saving..." : "Save and re-render"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={isDisabled}
          onClick={() => {
            setClips(toManual(initialClips, transitions));
            setHookText(initialHook ?? "");
            setLook(initialLook);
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
