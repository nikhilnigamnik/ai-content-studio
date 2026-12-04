import { z } from "zod";

import { handleAnalyze } from "@/features/analysis/handlers";
import { handleInsights } from "@/features/insights/service";
import { handlePlan, updateEdit } from "@/features/edit-plan/service";
import type { JobType } from "@/features/jobs/types";
import { handleIngest, handleProxy } from "@/features/media/handlers";
import { updateAsset } from "@/features/media/service";
import { handleBeats, updateMusicTrack } from "@/features/music/service";
import { handleRender } from "@/features/render/service";

const assetPayload = z.object({ assetId: z.string() });
const editPayload = z.object({ editId: z.string() });
const trackPayload = z.object({ trackId: z.string() });

interface JobHandler {
  run: (payload: unknown) => Promise<void>;
  onFinalFailure: (payload: unknown, error: string) => void;
}

function assetHandler(run: (assetId: string) => Promise<void>): JobHandler {
  return {
    run: (payload) => run(assetPayload.parse(payload).assetId),
    onFinalFailure: (payload, error) =>
      updateAsset(assetPayload.parse(payload).assetId, { status: "failed", error }),
  };
}

function editHandler(run: (editId: string) => Promise<void>): JobHandler {
  return {
    run: (payload) => run(editPayload.parse(payload).editId),
    onFinalFailure: (payload, error) =>
      updateEdit(editPayload.parse(payload).editId, { status: "failed", error }),
  };
}

export const JOB_HANDLERS: Record<JobType, JobHandler> = {
  ingest: assetHandler(handleIngest),
  proxy: assetHandler(handleProxy),
  analyze: assetHandler(handleAnalyze),
  insights: {
    run: (payload) => handleInsights(assetPayload.parse(payload).assetId),
    onFinalFailure: (payload, error) => updateAsset(assetPayload.parse(payload).assetId, { insightsError: error }),
  },
  beats: {
    run: (payload) => handleBeats(trackPayload.parse(payload).trackId),
    onFinalFailure: (payload, error) =>
      updateMusicTrack(trackPayload.parse(payload).trackId, { analysisError: error }),
  },
  plan: editHandler(handlePlan),
  render: editHandler(handleRender),
};
