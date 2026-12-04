"use client";

import { Slider } from "@/components/ui/slider";
import { ROUTES } from "@/config/routes";
import { formatDuration } from "@/lib/format";

import type { ManualClip } from "../timeline";

interface ShotRowProps {
  assetId: string;
  clip: ManualClip;
  index: number;
  outStart: number;
  isFirst: boolean;
  isLast: boolean;
  isDisabled: boolean;
  onChange: (clip: ManualClip) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

const NUDGE_SEC = 0.5;
const INPUT_CLASSES = "w-20 rounded-md border border-line-strong bg-field px-2 py-1 text-sm text-fg shadow-xs outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-3 focus:ring-accent/15";
const ICON_BUTTON_CLASSES =
  "rounded-md border border-line-strong bg-surface px-2 py-1 text-xs text-secondary shadow-xs hover:bg-surface-hover disabled:opacity-40";

// Tailwind cannot generate arbitrary positions at runtime, so the preview uses thirds
function focusClass(focusX: number): string {
  if (focusX < 1 / 3) return "object-left";
  if (focusX > 2 / 3) return "object-right";
  return "object-center";
}

function formatFocus(focusX: number): string {
  if (focusX < 1 / 3) return "Left";
  if (focusX > 2 / 3) return "Right";
  return "Centre";
}

function toNumber(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function ShotRow(props: ShotRowProps) {
  const { clip, isDisabled } = props;
  const frameTime = clip.sourceStart + clip.duration / 2;

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface p-2 shadow-xs">
      {/* eslint-disable-next-line @next/next/no-img-element -- local frames served by our own route */}
      <img
        src={ROUTES.assetFrame(props.assetId, frameTime)}
        alt={`Shot ${props.index + 1}`}
        className={`h-16 w-28 rounded object-cover ${focusClass(clip.focusX)}`}
      />
      <div className="w-14 text-xs text-muted">
        <p className="font-medium text-secondary">#{props.index + 1}</p>
        <p>{formatDuration(props.outStart)}</p>
      </div>
      <label className="text-xs text-muted">
        Start
        <div className="flex items-center gap-1">
          <button
            type="button"
            className={ICON_BUTTON_CLASSES}
            disabled={isDisabled}
            onClick={() => props.onChange({ ...clip, sourceStart: Math.max(0, clip.sourceStart - NUDGE_SEC) })}
          >
            -
          </button>
          <input
            type="number"
            step={0.1}
            min={0}
            value={clip.sourceStart}
            disabled={isDisabled}
            className={INPUT_CLASSES}
            onChange={(event) => props.onChange({ ...clip, sourceStart: toNumber(event.target.value, clip.sourceStart) })}
          />
          <button
            type="button"
            className={ICON_BUTTON_CLASSES}
            disabled={isDisabled}
            onClick={() => props.onChange({ ...clip, sourceStart: clip.sourceStart + NUDGE_SEC })}
          >
            +
          </button>
        </div>
      </label>
      <label className="text-xs text-muted">
        Length
        <input
          type="number"
          step={0.1}
          min={0.2}
          value={clip.duration}
          disabled={isDisabled}
          className={`${INPUT_CLASSES} block`}
          onChange={(event) => props.onChange({ ...clip, duration: toNumber(event.target.value, clip.duration) })}
        />
      </label>
      <div className="w-36 text-xs text-muted">
        Crop focus
        <Slider
          ariaLabel={`Crop focus for shot ${props.index + 1}`}
          min={0}
          max={1}
          step={0.05}
          value={clip.focusX}
          isDisabled={isDisabled}
          formatValue={formatFocus}
          onValueChange={(focusX) => props.onChange({ ...clip, focusX })}
        />
      </div>
      <p className="min-w-0 flex-1 truncate text-xs text-muted" title={clip.reason}>
        {clip.reason}
      </p>
      <div className="flex gap-1">
        <button type="button" className={ICON_BUTTON_CLASSES} disabled={isDisabled || props.isFirst} onClick={() => props.onMove(-1)}>
          Up
        </button>
        <button type="button" className={ICON_BUTTON_CLASSES} disabled={isDisabled || props.isLast} onClick={() => props.onMove(1)}>
          Down
        </button>
        <button type="button" className={ICON_BUTTON_CLASSES} disabled={isDisabled} onClick={props.onRemove}>
          Remove
        </button>
      </div>
    </li>
  );
}
