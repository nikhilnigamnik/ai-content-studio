import { Suspense } from "react";

import { connection } from "next/server";

import { LoadingState } from "@/components/common/loading-state";
import { PageContainer } from "@/components/layout/page-container";
import { BUILT_IN_PRESETS, CAPTION_STYLE_OPTIONS, DEFAULT_PRESET_ID, TRANSITION_OPTIONS } from "@/config/presets";

import { listLutFiles, listPresets, type PresetSummary } from "../service";
import { PresetActions, PresetEditor } from "./preset-actions";

function describePacing(preset: PresetSummary): string {
  const beats = preset.beatsPerCut === 1 ? "every beat" : `every ${preset.beatsPerCut} beats`;
  return `${preset.targetDurationSec}s target · shots ${preset.minShotSec}-${preset.maxShotSec}s · cut ${beats}`;
}

function describeLook(preset: PresetSummary): string {
  const transition = TRANSITION_OPTIONS.find((option) => option.value === preset.transition)?.label ?? preset.transition;
  const captions = CAPTION_STYLE_OPTIONS.find((option) => option.value === preset.captionStyle)?.label ?? preset.captionStyle;
  const fade = preset.transition === "crossfade" ? ` ${preset.crossfadeSec}s` : "";
  return `${transition}${fade} · ${preset.lutFile ?? "no grade"} · ${captions}`;
}

function describeMix(preset: PresetSummary): string {
  return `Music ${Math.round(preset.musicVolume * 100)}% · original ${Math.round(preset.originalAudioVolume * 100)}%`;
}

async function PresetGrid() {
  await connection();
  const presets = listPresets();
  const lutFiles = await listLutFiles();
  const template = BUILT_IN_PRESETS.find((preset) => preset.id === DEFAULT_PRESET_ID) ?? BUILT_IN_PRESETS[0];

  return (
    <div className="space-y-6">
      <PresetEditor
        title="New preset"
        triggerLabel="New preset"
        triggerVariant="primary"
        initial={{ ...template, label: "", brief: "" }}
        lutFiles={lutFiles}
      />
      <ul className="grid gap-4 md:grid-cols-2">
        {presets.map((preset) => (
          <li key={preset.id} className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-surface shadow-card p-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-medium">{preset.label}</h2>
                <span className="rounded bg-surface-hover px-2 py-0.5 text-xs text-secondary">
                  {preset.isBuiltIn ? "Built-in" : "Custom"}
                </span>
              </div>
              <p className="line-clamp-3 text-sm text-secondary">{preset.brief}</p>
              <ul className="space-y-0.5 text-xs text-muted">
                <li>{describePacing(preset)}</li>
                <li>{describeLook(preset)}</li>
                <li>{describeMix(preset)}</li>
              </ul>
            </div>
            <PresetActions preset={preset} isBuiltIn={preset.isBuiltIn} lutFiles={lutFiles} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PresetsPage() {
  return (
    <PageContainer
      title="Style presets"
      description="Pacing, colour grade, transitions, captions and audio mix for each kind of edit. Built-in presets are read-only; duplicate one to make your own."
    >
      <Suspense fallback={<LoadingState label="Loading presets" />}>
        <PresetGrid />
      </Suspense>
    </PageContainer>
  );
}
