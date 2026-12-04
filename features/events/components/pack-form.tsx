"use client";

import { useState, useTransition } from "react";

import { addDays, format } from "date-fns";

import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PACK_FORMATS } from "@/config/events";
import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { PLATFORM_RULES } from "@/config/platforms";
import { DEFAULT_PRESET_ID, NO_MUSIC_TRACK_VALUE } from "@/config/presets";
import type { SelectOption } from "@/types/common";

import { createPackAction } from "../actions";

interface PackFormProps {
  eventId: string;
  presetOptions: SelectOption[];
  musicOptions: SelectOption[];
  hasReadyClips: boolean;
}

const DAY_FORMAT = "yyyy-MM-dd";

export function PackForm({ eventId, presetOptions, musicOptions, hasReadyClips }: PackFormProps) {
  const [presetId, setPresetId] = useState(
    presetOptions.some((option) => option.value === DEFAULT_PRESET_ID) ? DEFAULT_PRESET_ID : (presetOptions[0]?.value ?? ""),
  );
  const [musicTrackId, setMusicTrackId] = useState(musicOptions[0]?.value ?? NO_MUSIC_TRACK_VALUE);
  const [formatIds, setFormatIds] = useState<Set<ExportFormatId>>(new Set(PACK_FORMATS.map((entry) => entry.formatId)));
  const [startDate, setStartDate] = useState(() => format(addDays(new Date(), 1), DAY_FORMAT));
  const [instructions, setInstructions] = useState("");
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggleFormat(formatId: ExportFormatId, isChecked: boolean) {
    setFormatIds((current) => {
      const next = new Set(current);
      if (isChecked) next.add(formatId);
      else next.delete(formatId);
      return next;
    });
  }

  function submit() {
    setMessage(null);
    startTransition(async () => {
      const result = await createPackAction({
        eventId,
        presetId,
        musicTrackId: musicTrackId === NO_MUSIC_TRACK_VALUE ? null : musicTrackId,
        formatIds: [...formatIds],
        startDate,
        instructions,
      });
      setMessage(
        result.success
          ? { text: "Pack started. Progress shows below; drafts appear as each video finishes.", isError: false }
          : { text: result.error ?? "Could not start the pack", isError: true },
      );
    });
  }

  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface p-4 shadow-card">
      <div className="grid gap-3 sm:grid-cols-3">
        <FormField label="Style" htmlFor="pack-preset">
          <Select id="pack-preset" ariaLabel="Style preset" value={presetId} onValueChange={setPresetId} options={presetOptions} />
        </FormField>
        <FormField label="Music" htmlFor="pack-music">
          <Select
            id="pack-music"
            ariaLabel="Music track"
            value={musicTrackId}
            onValueChange={setMusicTrackId}
            options={[{ value: NO_MUSIC_TRACK_VALUE, label: "No music" }, ...musicOptions]}
          />
        </FormField>
        <FormField label="First post on" htmlFor="pack-start" hint="Then one post a day">
          <Input id="pack-start" type="date" value={startDate} min={format(new Date(), DAY_FORMAT)} onChange={(event) => setStartDate(event.target.value)} />
        </FormField>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-fg">Formats</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {PACK_FORMATS.map(({ formatId, platform }) => (
            <Checkbox
              key={formatId}
              id={`pack-format-${formatId}`}
              label={`${EXPORT_FORMATS[formatId].label}, posted to ${PLATFORM_RULES[platform].label}`}
              isChecked={formatIds.has(formatId)}
              onCheckedChange={(isChecked) => toggleFormat(formatId, isChecked)}
            />
          ))}
        </div>
      </div>
      <FormField label="Notes for Claude (optional)" htmlFor="pack-notes">
        <Textarea
          id="pack-notes"
          rows={2}
          value={instructions}
          maxLength={2000}
          placeholder="Lead with the cake cutting. Mention the venue and say thank you to the guests."
          onChange={(event) => setInstructions(event.target.value)}
        />
      </FormField>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled={isPending || !hasReadyClips || formatIds.size === 0 || !presetId} onClick={submit}>
          {isPending ? "Starting..." : `Make ${formatIds.size} ${formatIds.size === 1 ? "video" : "videos"} and drafts`}
        </Button>
        <p className="text-xs text-muted">Nothing is posted. Every draft waits for you to approve its time.</p>
      </div>
      {!hasReadyClips && <p className="text-sm text-muted">Wait until at least one video has finished analysing.</p>}
      {message && <p className={`text-sm ${message.isError ? "text-danger" : "text-success"}`}>{message.text}</p>}
    </div>
  );
}
