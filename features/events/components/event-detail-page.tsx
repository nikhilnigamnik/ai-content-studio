import { Suspense } from "react";

import { format } from "date-fns";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { AutoRefresh } from "@/components/common/auto-refresh";
import { EmptyState } from "@/components/common/empty-state";
import { LoadingState } from "@/components/common/loading-state";
import { Stat } from "@/components/common/stat";
import { BackLink } from "@/components/layout/back-link";
import { PAGE_CLASSES } from "@/components/layout/page-container";
import { Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { ROUTES } from "@/config/routes";
import { EditList } from "@/features/edit-plan/components/edit-list";
import { NewEditForm } from "@/features/edit-plan/components/new-edit-form";
import { listMusicTracks } from "@/features/music/service";
import { getPresetLabels, listPresets } from "@/features/presets/service";
import { formatDuration } from "@/lib/format";

import { listPacks, packItems } from "../pack";
import { pickableClips } from "../pickable";
import { getEventSummary, listEventEdits } from "../service";
import { AddClipsForm, DeleteEventButton, RemoveClipButton, RenameEventForm } from "./event-actions";
import { PackForm } from "./pack-form";
import { PackList } from "./pack-list";

const BUSY_ASSET_STATUSES = new Set(["queued", "probing", "proxying", "analyzing"]);
const FRAME_AT_SEC = 1;

interface EventDetailPageProps {
  params: Promise<{ id: string }>;
}

function loadSummary(id: string) {
  try {
    return getEventSummary(id);
  } catch {
    notFound();
  }
}

async function EventDetail({ params }: EventDetailPageProps) {
  await connection();
  const { id } = await params;
  const { event, clips, readyCount, totalSec } = loadSummary(id);
  const edits = listEventEdits(id);
  const presetLabels = getPresetLabels();
  const packs = listPacks(id).map((pack) => ({ pack, items: packItems(pack), presetLabel: presetLabels.get(pack.presetId) ?? pack.presetId }));
  const presetOptions = listPresets().map((preset) => ({ value: preset.id, label: preset.label }));
  const musicOptions = listMusicTracks().map((track) => ({ value: track.id, label: track.title }));
  const recorded = clips.map((clip) => clip.recordedAt).filter((date): date is Date => date !== null);

  const isActive =
    clips.some((clip) => BUSY_ASSET_STATUSES.has(clip.status)) ||
    edits.some((edit) => edit.status === "planning" || edit.status === "rendering") ||
    packs.some(({ items }) => items.some((item) => item.stage === "preparing"));

  return (
    <div className="space-y-10">
      <AutoRefresh isActive={isActive} />
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-fg">{event.name}</h1>
          <p className="text-sm text-muted">Clips are in the order they were recorded. Claude can use any of them in one edit.</p>
        </div>
        <DeleteEventButton eventId={event.id} name={event.name} />
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Videos" value={clips.length} hint={`${readyCount} ready to edit`} />
        <Stat label="Footage" value={formatDuration(totalSec)} hint="Total length" />
        <Stat label="Recorded" value={recorded.length > 0 ? format(recorded[0], "d MMM") : "-"} hint={recorded.length > 0 ? `${format(recorded[0], "HH:mm")} - ${format(recorded.at(-1)!, "HH:mm")}` : "No recording times"} />
        <Stat label="Edits" value={edits.length} hint={`${packs.length} ${packs.length === 1 ? "pack" : "packs"}`} />
      </div>

      <Section title="Event pack" description="One button for the whole event: a finished video per format, thumbnails, captions written for each platform and a proposed posting week. Everything is saved as drafts for you to approve.">
        <PackForm eventId={event.id} presetOptions={presetOptions} musicOptions={musicOptions} hasReadyClips={readyCount > 0} />
        <PackList packs={packs} />
      </Section>

      <Section title="Clips" description={`${clips.length} ${clips.length === 1 ? "video" : "videos"}, earliest first.`}>
        {clips.length === 0 ? (
          <EmptyState title="No videos in this event" description="Add videos from your library below." />
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface shadow-card">
            {clips.map((clip, index) => (
              <li key={clip.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="w-6 shrink-0 text-right text-xs text-muted">{index + 1}</span>
                {clip.status === "ready" ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- local frames served by our own route */
                  <img
                    src={ROUTES.assetFrame(clip.id, Math.min(FRAME_AT_SEC, (clip.durationSec ?? 0) / 2))}
                    alt=""
                    className="h-12 w-20 shrink-0 rounded-md bg-subtle object-cover"
                  />
                ) : (
                  <span className="h-12 w-20 shrink-0 rounded-md bg-subtle" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-fg">{clip.fileName}</p>
                  <p className="text-xs text-muted">
                    {clip.recordedAt ? format(clip.recordedAt, "d MMM, HH:mm:ss") : "Recording time unknown"} · {formatDuration(clip.durationSec)}
                    {clip.analysis && clip.analysis.transcript.segments.length > 0 && ` · ${clip.analysis.transcript.segments.length} spoken lines`}
                    {!clip.hasAudio && clip.status === "ready" && " · no sound"}
                  </p>
                </div>
                {clip.status !== "ready" && <Badge status={clip.status} />}
                <RemoveClipButton eventId={event.id} assetId={clip.id} fileName={clip.fileName} />
              </li>
            ))}
          </ul>
        )}
        <details className="rounded-xl border border-line bg-subtle p-4">
          <summary className="cursor-pointer text-sm font-medium text-fg">Add videos from the library</summary>
          <div className="pt-3">
            <AddClipsForm eventId={event.id} clips={pickableClips(event.id)} />
          </div>
        </details>
      </Section>

      <Section title="Single edit" description="Cut one edit from all the clips, with your own style, format and notes.">
        {readyCount > 0 ? (
          <NewEditForm target={{ kind: "event", id: event.id }} presetOptions={presetOptions} musicOptions={musicOptions} />
        ) : (
          <p className="text-sm text-muted">Available once a video has finished analysing.</p>
        )}
      </Section>

      <Section title="Edits">
        <EditList edits={edits} assets={clips} presetLabels={presetLabels} emptyDescription="Edits and pack videos from this event appear here." />
      </Section>

      <Section title="Event details">
        <RenameEventForm eventId={event.id} name={event.name} />
      </Section>
    </div>
  );
}

export function EventDetailPage({ params }: EventDetailPageProps) {
  return (
    <main className={PAGE_CLASSES}>
      <BackLink href={ROUTES.events} label="Back to events" />
      <Suspense fallback={<LoadingState label="Loading event" />}>
        <EventDetail params={params} />
      </Suspense>
    </main>
  );
}
