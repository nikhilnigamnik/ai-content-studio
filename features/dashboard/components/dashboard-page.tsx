import { Suspense } from "react";

import { connection } from "next/server";

import { LoadingState } from "@/components/common/loading-state";
import { ActionButton } from "@/components/common/action-button";
import { AutoRefresh } from "@/components/common/auto-refresh";
import { Stat } from "@/components/common/stat";
import { PageContainer } from "@/components/layout/page-container";
import { Section } from "@/components/layout/section";
import { DATA_PATHS } from "@/config/paths";
import { EditList } from "@/features/edit-plan/components/edit-list";
import { listEventNames } from "@/features/events/names";
import { listEdits } from "@/features/edit-plan/service";
import { setQueuePausedAction } from "@/features/jobs/actions";
import { JobList } from "@/features/jobs/components/job-list";
import { listRecentJobs } from "@/features/jobs/service";
import { ImportForm } from "@/features/media/components/import-form";
import { MediaLibrary } from "@/features/media/components/media-library";
import { listAssets } from "@/features/media/service";
import { MusicLibrary } from "@/features/music/components/music-library";
import { listMusicTracks } from "@/features/music/service";
import { getPresetLabels, listPresets } from "@/features/presets/service";
import { getSettings } from "@/features/settings/service";
import { StoragePanel } from "@/features/storage/components/storage-panel";
import { getStorageReport } from "@/features/storage/service";

const ACTIVE_ASSET_STATUSES = new Set(["queued", "probing", "proxying", "analyzing"]);
const ACTIVE_EDIT_STATUSES = new Set(["planning", "rendering"]);
const JOBS_SHOWN = 8;

async function DashboardData() {
  await connection();
  const assets = listAssets();
  const edits = listEdits();
  const jobs = listRecentJobs();
  const musicTracks = listMusicTracks();
  const storage = await getStorageReport();
  const presetOptions = listPresets().map((preset) => ({ value: preset.id, label: preset.label }));
  const isQueuePaused = getSettings("queue").isPaused;
  const eventNames = listEventNames();

  const isActive =
    assets.some((asset) => ACTIVE_ASSET_STATUSES.has(asset.status)) ||
    edits.some((edit) => ACTIVE_EDIT_STATUSES.has(edit.status)) ||
    musicTracks.some((track) => !track.beatGrid && !track.analysisError) ||
    jobs.some((job) => job.status === "running" || (job.status === "queued" && !isQueuePaused));
  const activeJobs = jobs.filter((job) => job.status === "queued" || job.status === "running");
  const analysingAssetIds = new Set(
    activeJobs.filter((job) => job.type === "insights").map((job) => String(job.payload.assetId)),
  );
  const readyCount = assets.filter((asset) => asset.status === "ready").length;
  const doneCount = edits.filter((edit) => edit.status === "done").length;

  return (
    <div className="space-y-10">
      <AutoRefresh isActive={isActive} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Videos" value={assets.length} hint={`${readyCount} ready to edit`} />
        <Stat label="Edits" value={edits.length} hint={`${doneCount} rendered`} />
        <Stat label="Music tracks" value={musicTracks.length} hint="Licensed tracks only" />
        <Stat label="Jobs in progress" value={activeJobs.length} hint={isQueuePaused ? "Queue paused" : "One runs at a time"} />
      </div>
      <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-10">
          <Section title="Videos" description="Source footage. Pick a style and format to make an edit.">
            <MediaLibrary assets={assets} musicTracks={musicTracks} presetOptions={presetOptions} analysingAssetIds={analysingAssetIds} eventNames={eventNames} />
          </Section>
          <Section title="Edits" description="Open an edit to adjust shots, render final quality and publish.">
            <EditList edits={edits} assets={assets} presetLabels={getPresetLabels()} eventNames={eventNames} />
          </Section>
          <Section title="Music">
            <MusicLibrary tracks={musicTracks} musicDir={DATA_PATHS.music} />
          </Section>
        </div>
        <div className="space-y-10">
          <Section title="Storage">
            <StoragePanel report={storage} />
          </Section>
          <Section
            title="Jobs"
            description={isQueuePaused ? "Paused. The running job finishes, nothing new starts." : jobs.length > JOBS_SHOWN ? `Latest ${JOBS_SHOWN}` : undefined}
            actions={
              <ActionButton
                label={isQueuePaused ? "Resume" : "Pause"}
                variant={isQueuePaused ? "primary" : "secondary"}
                action={setQueuePausedAction.bind(null, !isQueuePaused)}
              />
            }
          >
            <JobList jobs={jobs.slice(0, JOBS_SHOWN)} />
          </Section>
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  return (
    <PageContainer title="Library" description="Import footage and music, create edits and follow the job queue.">
      <ImportForm inboxPath={DATA_PATHS.inbox} />
      <Suspense fallback={<LoadingState label="Loading library" />}>
        <DashboardData />
      </Suspense>
    </PageContainer>
  );
}
