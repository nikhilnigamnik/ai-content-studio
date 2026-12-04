"use client";

import { ArrowDownIcon, ArrowUpIcon, MinusIcon, PlusIcon, TrashIcon } from "@radix-ui/react-icons";

import { IconButton } from "@/components/ui/icon-button";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { TRANSITION_OPTIONS, TRANSITION_IDS } from "@/config/presets";
import { ROUTES } from "@/config/routes";
import { formatDuration } from "@/lib/format";

import type { ManualClip } from "../timeline";

interface ShotRowProps {
  assetId: string;
  // Which video the shot comes from, for event edits
  sourceName?: string;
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
const INPUT_CLASSES = "h-7 w-20 rounded-md border border-line-strong bg-field px-2 py-1 text-sm text-fg shadow-xs outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-3 focus:ring-accent/15";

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
  const shotNumber = props.index + 1;

  return (
    <li className="flex gap-3 rounded-xl border border-line bg-surface p-2.5 shadow-xs">
      {/* eslint-disable-next-line @next/next/no-img-element -- local frames served by our own route */}
      <img
        src={ROUTES.assetFrame(props.assetId, frameTime)}
        alt={`Shot ${shotNumber}`}
        className={`h-20 w-32 shrink-0 rounded-lg bg-subtle object-cover ${focusClass(clip.focusX)}`}
      />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-xs">
            <span className="font-medium text-fg">Shot {shotNumber}</span>
            <span className="text-muted"> · plays at {formatDuration(props.outStart)}</span>
            {props.sourceName && <span className="text-secondary"> · {props.sourceName}</span>}
            {clip.reason && <span className="text-muted" title={clip.reason}> · {clip.reason}</span>}
          </p>
          <div className="flex shrink-0 gap-1">
            <IconButton label="Move up" disabled={isDisabled || props.isFirst} onClick={() => props.onMove(-1)}>
              <ArrowUpIcon className="size-3.5" />
            </IconButton>
            <IconButton label="Move down" disabled={isDisabled || props.isLast} onClick={() => props.onMove(1)}>
              <ArrowDownIcon className="size-3.5" />
            </IconButton>
            <IconButton label="Remove shot" tone="danger" disabled={isDisabled} onClick={props.onRemove}>
              <TrashIcon className="size-3.5" />
            </IconButton>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <p className="text-xs text-muted">Start (seconds)</p>
            <div className="flex items-center gap-1">
              <IconButton
                label={`${NUDGE_SEC} s earlier`}
                disabled={isDisabled}
                onClick={() => props.onChange({ ...clip, sourceStart: Math.max(0, clip.sourceStart - NUDGE_SEC) })}
              >
                <MinusIcon className="size-3.5" />
              </IconButton>
              <input
                type="number"
                step={0.1}
                min={0}
                value={clip.sourceStart}
                disabled={isDisabled}
                aria-label={`Start of shot ${shotNumber} in seconds`}
                className={INPUT_CLASSES}
                onChange={(event) => props.onChange({ ...clip, sourceStart: toNumber(event.target.value, clip.sourceStart) })}
              />
              <IconButton
                label={`${NUDGE_SEC} s later`}
                disabled={isDisabled}
                onClick={() => props.onChange({ ...clip, sourceStart: clip.sourceStart + NUDGE_SEC })}
              >
                <PlusIcon className="size-3.5" />
              </IconButton>
            </div>
          </div>
          <label className="space-y-1 text-xs text-muted">
            <span className="block">Length (seconds)</span>
            <input
              type="number"
              step={0.1}
              min={0.2}
              value={clip.duration}
              disabled={isDisabled}
              className={INPUT_CLASSES}
              onChange={(event) => props.onChange({ ...clip, duration: toNumber(event.target.value, clip.duration) })}
            />
          </label>
          {!props.isFirst && (
            <div className="w-36 space-y-1 text-xs text-muted">
              <p>Into this shot</p>
              <Select
                ariaLabel={`Transition into shot ${shotNumber}`}
                options={TRANSITION_OPTIONS}
                value={clip.transition}
                isDisabled={isDisabled}
                className="h-7"
                onValueChange={(value) => {
                  const transition = TRANSITION_IDS.find((id) => id === value);
                  if (transition) props.onChange({ ...clip, transition });
                }}
              />
            </div>
          )}
          <div className="w-44 space-y-1 text-xs text-muted">
            <p>Crop focus</p>
            <Slider
              ariaLabel={`Crop focus for shot ${shotNumber}`}
              min={0}
              max={1}
              step={0.05}
              value={clip.focusX}
              isDisabled={isDisabled}
              formatValue={formatFocus}
              onValueChange={(focusX) => props.onChange({ ...clip, focusX })}
            />
          </div>
        </div>
      </div>
    </li>
  );
}
