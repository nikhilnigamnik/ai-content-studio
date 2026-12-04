import { Suspense, type ReactNode } from "react";

import Link from "next/link";
import { connection } from "next/server";

import { AutoRefresh } from "@/components/common/auto-refresh";
import { DATA_PATHS } from "@/config/paths";
import { ROUTES } from "@/config/routes";
import { APP_DESCRIPTION, APP_NAME } from "@/config/site";
import { EditList } from "@/features/edit-plan/components/edit-list";
import { listEdits } from "@/features/edit-plan/service";
import { JobList } from "@/features/jobs/components/job-list";
import { listRecentJobs } from "@/features/jobs/service";
import { ImportForm } from "@/features/media/components/import-form";
import { MediaLibrary } from "@/features/media/components/media-library";
import { listAssets } from "@/features/media/service";
import { MusicLibrary } from "@/features/music/components/music-library";
import { listMusicTracks } from "@/features/music/service";
import { getPresetLabels, listPresets } from "@/features/presets/service";
import { StoragePanel } from "@/features/storage/components/storage-panel";
import { getStorageReport } from "@/features/storage/service";

const ACTIVE_ASSET_STATUSES = new Set(["queued", "probing", "proxying", "analyzing"]);
const ACTIVE_EDIT_STATUSES = new Set(["planning", "rendering"]);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold tracking-wide text-neutral-400 uppercase">{title}</h2>
      {children}
    </section>
  );
}

async function DashboardData() {
  await connection();
  const assets = listAssets();
  const edits = listEdits();
  const jobs = listRecentJobs();
  const musicTracks = listMusicTracks();
  const storage = await getStorageReport();
  const presetOptions = listPresets().map((preset) => ({ value: preset.id, label: preset.label }));

  const isActive =
    assets.some((asset) => ACTIVE_ASSET_STATUSES.has(asset.status)) ||
    edits.some((edit) => ACTIVE_EDIT_STATUSES.has(edit.status)) ||
    musicTracks.some((track) => !track.beatGrid && !track.analysisError) ||
    jobs.some((job) => job.status === "queued" || job.status === "running");

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
      <AutoRefresh isActive={isActive} />
      <div className="space-y-10">
        <Section title="Edits">
          <EditList edits={edits} assets={assets} presetLabels={getPresetLabels()} />
        </Section>
        <Section title="Videos">
          <MediaLibrary assets={assets} musicTracks={musicTracks} presetOptions={presetOptions} />
        </Section>
        <Section title="Music">
          <MusicLibrary tracks={musicTracks} musicDir={DATA_PATHS.music} />
        </Section>
      </div>
      <div className="space-y-10">
        <Section title="Storage">
          <StoragePanel report={storage} />
        </Section>
        <Section title="Jobs">
          <JobList jobs={jobs} />
        </Section>
      </div>
    </div>
  );
}

export function DashboardPage() {
  return (
    <main className="mx-auto max-w-7xl space-y-10 px-6 py-8">
      <header className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">{APP_NAME}</h1>
            <p className="text-sm text-neutral-500">{APP_DESCRIPTION}</p>
          </div>
          <Link
            href={ROUTES.presets}
            className="rounded-md border border-neutral-700 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800"
          >
            Style presets
          </Link>
        </div>
        <ImportForm inboxPath={DATA_PATHS.inbox} />
      </header>
      <Suspense fallback={<p className="text-sm text-neutral-500">Loading library...</p>}>
        <DashboardData />
      </Suspense>
    </main>
  );
}
