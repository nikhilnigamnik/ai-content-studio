import { z } from "zod";

import { handleAnalyze } from "@/features/analysis/handlers";
import { handlePlan, updateEdit } from "@/features/edit-plan/service";
import type { JobType } from "@/features/jobs/types";
import { handleIngest, handleProxy } from "@/features/media/handlers";
import { updateAsset } from "@/features/media/service";
import { handleRender } from "@/features/render/service";

const assetPayload = z.object({ assetId: z.string() });
const editPayload = z.object({ editId: z.string() });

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
  plan: editHandler(handlePlan),
  render: editHandler(handleRender),
};
