import { z } from "zod";

import { handleAdPlan } from "@/features/ads/planner";
import { handleAdCreate, handleAdSync } from "@/features/ads/operations";
import { updateCampaign } from "@/features/ads/service";
import { handleAnalyze } from "@/features/analysis/handlers";
import { handlePlan, updateEdit } from "@/features/edit-plan/service";
import { handlePackStep, markPackStepFailed } from "@/features/events/pack";
import { handleImageEdit } from "@/features/images/editor";
import { handleImageInsights, markImageInsightsFailed } from "@/features/images/insights";
import { imageOperationSchema } from "@/features/images/schema";
import { updateImage } from "@/features/images/service";
import { handleInsights } from "@/features/insights/service";
import type { JobType } from "@/features/jobs/types";
import { handleMaintenance } from "@/features/maintenance/service";
import { handleIngest, handleProxy } from "@/features/media/handlers";
import { updateAsset } from "@/features/media/service";
import { handleBeats, updateMusicTrack } from "@/features/music/service";
import { PUBLISHERS } from "@/features/publishing/platforms";
import { markPublishFailed, runPublish } from "@/features/publishing/service";
import { handlePerformanceReport, handleStatsRefresh } from "@/features/publishing/stats";
import { handleRender } from "@/features/render/service";
import { handleThumbnails } from "@/features/thumbnails/service";
import { handleWaSend, updateWaCampaign } from "@/features/whatsapp/campaigns";
import { syncWhatsappAccount } from "@/features/whatsapp/cloud-api";
import { createLogger } from "@/lib/logger";

const log = createLogger("worker");

const assetPayload = z.object({ assetId: z.string() });
const editPayload = z.object({ editId: z.string() });
const trackPayload = z.object({ trackId: z.string() });
const postPayload = z.object({ postId: z.string() });
const campaignPayload = z.object({ campaignId: z.string() });
const thumbnailPayload = z.object({ editId: z.string(), thumbnailId: z.string().optional(), shouldEnhance: z.boolean().optional() });
const imagePayload = z.object({ imageId: z.string(), operation: imageOperationSchema });
const imageIdPayload = z.object({ imageId: z.string() });
const syncPayload = z.object({ campaignId: z.string().optional() });

interface JobHandler {
  run: (payload: unknown) => Promise<void>;
  onFinalFailure: (payload: unknown, error: string) => void;
}

function assetHandler(run: (assetId: string) => Promise<void>): JobHandler {
  return {
    run: (payload) => run(assetPayload.parse(payload).assetId),
    onFinalFailure: (payload, error) => updateAsset(assetPayload.parse(payload).assetId, { status: "failed", error }),
  };
}

function editHandler(run: (editId: string) => Promise<void>): JobHandler {
  return {
    run: (payload) => run(editPayload.parse(payload).editId),
    onFinalFailure: (payload, error) => updateEdit(editPayload.parse(payload).editId, { status: "failed", error }),
  };
}

function logOnly(run: (payload: unknown) => Promise<void>): JobHandler {
  return { run, onFinalFailure: (_payload, error) => log.error(error) };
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
    onFinalFailure: (payload, error) => updateMusicTrack(trackPayload.parse(payload).trackId, { analysisError: error }),
  },
  plan: editHandler(handlePlan),
  render: editHandler(handleRender),
  publish: {
    run: (payload) => runPublish(postPayload.parse(payload).postId, PUBLISHERS),
    onFinalFailure: (payload, error) => markPublishFailed(postPayload.parse(payload).postId, error),
  },
  thumbnails: logOnly((payload) => {
    const { editId, thumbnailId, shouldEnhance } = thumbnailPayload.parse(payload);
    return handleThumbnails(editId, thumbnailId, shouldEnhance);
  }),
  packStep: {
    run: (payload) => handlePackStep(editPayload.parse(payload).editId),
    // The video itself is fine, so the edit keeps its done status and only shows the error
    onFinalFailure: (payload, error) => markPackStepFailed(editPayload.parse(payload).editId, error),
  },
  imageEdit: {
    run: (payload) => {
      const { imageId, operation } = imagePayload.parse(payload);
      return handleImageEdit(imageId, operation);
    },
    onFinalFailure: (payload, error) => updateImage(imagePayload.parse(payload).imageId, { status: "failed", error }),
  },
  imageInsights: {
    run: (payload) => handleImageInsights(imageIdPayload.parse(payload).imageId),
    onFinalFailure: (payload, error) => markImageInsightsFailed(imageIdPayload.parse(payload).imageId, error),
  },
  adPlan: {
    run: (payload) => handleAdPlan(campaignPayload.parse(payload).campaignId),
    onFinalFailure: (payload, error) => updateCampaign(campaignPayload.parse(payload).campaignId, { status: "failed", error }),
  },
  adCreate: {
    run: (payload) => handleAdCreate(campaignPayload.parse(payload).campaignId),
    // Some objects may exist on the platform already; they are all PAUSED, so nothing spends
    onFinalFailure: (payload, error) => updateCampaign(campaignPayload.parse(payload).campaignId, { status: "failed", error }),
  },
  adSync: logOnly((payload) => handleAdSync(syncPayload.parse(payload).campaignId)),
  waSync: logOnly(() => syncWhatsappAccount()),
  waSend: {
    run: (payload) => handleWaSend(campaignPayload.parse(payload).campaignId),
    onFinalFailure: (payload, error) => updateWaCampaign(campaignPayload.parse(payload).campaignId, { status: "failed", error }),
  },
  statsRefresh: logOnly(() => handleStatsRefresh()),
  performanceReport: logOnly(() => handlePerformanceReport()),
  maintenance: logOnly(() => handleMaintenance()),
};
