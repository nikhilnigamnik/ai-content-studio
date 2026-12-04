import { randomUUID } from "node:crypto";

import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { DEFAULT_PRESET_ID } from "@/config/presets";
import { normalizePlan } from "@/features/edit-plan/normalize-plan";
import type { EditPlanDraft } from "@/features/edit-plan/schema";
import { enqueueJob } from "@/features/jobs/service";
import { listAssets } from "@/features/media/service";
import { ensureBeatGrid, listMusicTracks } from "@/features/music/service";
import { getPreset } from "@/features/presets/service";
import { db } from "@/lib/db";
import { edits } from "@/lib/db-schema";

// Queues a render for the newest ready video using evenly spaced shots instead
// of a Claude plan. Useful for testing grading, captions and music without an API key.
// Usage: pnpm render:test [presetId] [formatId]

async function main(): Promise<void> {
  const presetId = process.argv[2] ?? DEFAULT_PRESET_ID;
  const formatId = (process.argv[3] ?? "reels") as ExportFormatId;
  const preset = getPreset(presetId);
  const format = EXPORT_FORMATS[formatId];
  if (!preset || !format) throw new Error(`Unknown preset ${presetId} or format ${formatId}`);

  const asset = listAssets().find((item) => item.status === "ready");
  if (!asset?.analysis || asset.durationSec === null) throw new Error("No analysed video yet");

  const track = listMusicTracks()[0] ?? null;
  const beatGrid = track ? await ensureBeatGrid(track) : null;

  const shotCount = 12;
  const draft: EditPlanDraft = {
    title: "Test render",
    summary: "Evenly spaced shots for pipeline testing",
    hookText: "Launch night",
    musicStartSec: 0,
    segments: Array.from({ length: shotCount }, (_, index) => {
      const start = (asset.durationSec! / shotCount) * index;
      return { sourceStart: start, sourceEnd: start + preset.maxShotSec, focusX: 0.5, reason: "test" };
    }),
  };

  const plan = normalizePlan({
    draft,
    sources: [{ durationSec: asset.durationSec }],
    preset,
    maxDurationSec: Math.min(format.maxDurationSec, preset.targetDurationSec),
    musicBeats: beatGrid?.beats ?? null,
    musicDurationSec: track?.durationSec ?? null,
  });

  const id = randomUUID();
  db.insert(edits)
    .values({
      id,
      assetId: asset.id,
      presetId,
      formatId,
      musicTrackId: track?.id ?? null,
      quality: "preview",
      status: "rendering",
      plan,
    })
    .run();
  enqueueJob("render", { editId: id });
  console.log(
    `Queued render ${id}: ${plan.clips.length} clips, ${plan.durationSec}s, bpm ${beatGrid?.bpm ?? "none"}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
