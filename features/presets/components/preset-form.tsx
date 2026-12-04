"use client";

import { useActionState, useState } from "react";

import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  BEATS_PER_CUT_OPTIONS,
  CAPTION_STYLE_OPTIONS,
  MIN_ORIGINAL_VOLUME_FOR_CAPTIONS,
  NO_LUT_VALUE,
  PRESET_LIMITS,
  TRANSITION_OPTIONS,
  type StylePreset,
  type TransitionId,
} from "@/config/presets";
import type { ActionResult } from "@/types/common";

import { savePresetAction } from "../actions";

interface PresetFormProps {
  presetId?: string;
  initial: Omit<StylePreset, "id">;
  lutFiles: string[];
  onSaved: () => void;
}

const INITIAL_STATE: ActionResult<string> = { success: false };
const INPUT_CLASSES =
  "h-8 w-full rounded-md border border-neutral-700 bg-neutral-900 px-2.5 text-sm text-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-neutral-500";
const { shotSec, volume } = PRESET_LIMITS;

function formatVolume(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function PresetForm({ presetId, initial, lutFiles, onSaved }: PresetFormProps) {
  const [transition, setTransition] = useState<TransitionId>(initial.transition);
  const [state, formAction, isPending] = useActionState(
    async (previous: ActionResult<string>, formData: FormData) => {
      const result = await savePresetAction(previous, formData);
      if (result.success) onSaved();
      return result;
    },
    INITIAL_STATE,
  );

  const lutOptions = [
    { value: NO_LUT_VALUE, label: "No grade" },
    ...lutFiles.map((file) => ({ value: file, label: file })),
  ];
  const fieldId = (name: string) => `${presetId ?? "new"}-${name}`;

  return (
    <form action={formAction} className="space-y-5">
      {presetId && <input type="hidden" name="id" value={presetId} />}

      <FormField label="Name" htmlFor={fieldId("label")}>
        <input
          id={fieldId("label")}
          name="label"
          required
          maxLength={PRESET_LIMITS.labelMaxLength}
          defaultValue={initial.label}
          className={INPUT_CLASSES}
        />
      </FormField>

      <FormField
        label="Style brief for Claude"
        htmlFor={fieldId("brief")}
        hint="What to pick and how to tell the story. Claude reads this when it plans each edit."
      >
        <textarea
          id={fieldId("brief")}
          name="brief"
          required
          rows={4}
          maxLength={PRESET_LIMITS.briefMaxLength}
          defaultValue={initial.brief}
          className="w-full rounded-md border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-sm text-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-neutral-500"
        />
      </FormField>

      <fieldset className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <legend className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">Pacing</legend>
        <FormField label="Target length (s)" htmlFor={fieldId("target")}>
          <input
            id={fieldId("target")}
            name="targetDurationSec"
            type="number"
            min={PRESET_LIMITS.targetDurationSec.min}
            max={PRESET_LIMITS.targetDurationSec.max}
            step={1}
            defaultValue={initial.targetDurationSec}
            className={INPUT_CLASSES}
          />
        </FormField>
        <FormField label="Shortest shot (s)" htmlFor={fieldId("min-shot")}>
          <input
            id={fieldId("min-shot")}
            name="minShotSec"
            type="number"
            min={shotSec.min}
            max={shotSec.max}
            step={0.1}
            defaultValue={initial.minShotSec}
            className={INPUT_CLASSES}
          />
        </FormField>
        <FormField label="Longest shot (s)" htmlFor={fieldId("max-shot")}>
          <input
            id={fieldId("max-shot")}
            name="maxShotSec"
            type="number"
            min={shotSec.min}
            max={shotSec.max}
            step={0.1}
            defaultValue={initial.maxShotSec}
            className={INPUT_CLASSES}
          />
        </FormField>
        <FormField label="Cut every" htmlFor={fieldId("beats")}>
          <Select
            id={fieldId("beats")}
            name="beatsPerCut"
            ariaLabel="Beats per cut"
            defaultValue={String(initial.beatsPerCut)}
            options={BEATS_PER_CUT_OPTIONS.map((beats) => ({
              value: String(beats),
              label: beats === 1 ? "1 beat" : `${beats} beats`,
            }))}
            className="w-full"
          />
        </FormField>
      </fieldset>

      <fieldset className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <legend className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">Look</legend>
        <FormField label="Transition" htmlFor={fieldId("transition")}>
          <Select
            id={fieldId("transition")}
            name="transition"
            ariaLabel="Transition"
            value={transition}
            onValueChange={(value) => setTransition(value as TransitionId)}
            options={TRANSITION_OPTIONS}
            className="w-full"
          />
        </FormField>
        {transition === "crossfade" && (
          <FormField label="Crossfade (s)" htmlFor={fieldId("crossfade")}>
            <input
              id={fieldId("crossfade")}
              name="crossfadeSec"
              type="number"
              min={PRESET_LIMITS.crossfadeSec.min}
              max={PRESET_LIMITS.crossfadeSec.max}
              step={0.05}
              defaultValue={initial.crossfadeSec || PRESET_LIMITS.crossfadeSec.default}
              className={INPUT_CLASSES}
            />
          </FormField>
        )}
        <FormField label="Colour grade" htmlFor={fieldId("lut")}>
          <Select
            id={fieldId("lut")}
            name="lutFile"
            ariaLabel="Colour grade"
            defaultValue={initial.lutFile && lutFiles.includes(initial.lutFile) ? initial.lutFile : NO_LUT_VALUE}
            options={lutOptions}
            className="w-full"
          />
        </FormField>
        <FormField label="Captions" htmlFor={fieldId("captions")}>
          <Select
            id={fieldId("captions")}
            name="captionStyle"
            ariaLabel="Caption style"
            defaultValue={initial.captionStyle}
            options={CAPTION_STYLE_OPTIONS}
            className="w-full"
          />
        </FormField>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">Audio mix</legend>
        <FormField label="Music volume" htmlFor={fieldId("music-volume")}>
          <Slider
            name="musicVolume"
            ariaLabel="Music volume"
            min={volume.min}
            max={volume.max}
            step={volume.step}
            defaultValue={initial.musicVolume}
            formatValue={formatVolume}
          />
        </FormField>
        <FormField
          label="Original audio volume"
          htmlFor={fieldId("original-volume")}
          hint={`Speech captions need at least ${formatVolume(MIN_ORIGINAL_VOLUME_FOR_CAPTIONS)}.`}
        >
          <Slider
            name="originalAudioVolume"
            ariaLabel="Original audio volume"
            min={volume.min}
            max={volume.max}
            step={volume.step}
            defaultValue={initial.originalAudioVolume}
            formatValue={formatVolume}
          />
        </FormField>
      </fieldset>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : "Save preset"}
        </Button>
        {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      </div>
    </form>
  );
}
