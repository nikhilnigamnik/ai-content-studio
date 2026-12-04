"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { AUTO_CREATIVE_VALUE } from "@/config/ads";
import { ROUTES } from "@/config/routes";
import { enqueueJob } from "@/features/jobs/service";
import { toResult } from "@/lib/action-result";
import type { ActionResult } from "@/types/common";

import { activateCampaign, applyRecommendation, pauseCampaign, setRecommendationStatus } from "./operations";
import { adBriefSchema } from "./schema";
import { approveCampaign, createCampaignFromBrief, deleteCampaignDraft, replanCampaign } from "./service";

const idSchema = z.string().min(1);
const NONE = "none";

export async function createBriefAction(_previous: ActionResult<string>, formData: FormData): Promise<ActionResult<string>> {
  const values = Object.fromEntries(formData);
  const parsed = adBriefSchema.safeParse(values);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const creative = String(values.creative ?? NONE);
  const [kind, id] = creative.split(":");
  return toResult(() =>
    createCampaignFromBrief(parsed.data, {
      editId: kind === "edit" ? id : null,
      imageId: kind === "image" ? id : null,
      isAuto: creative === AUTO_CREATIVE_VALUE,
    }),
  );
}

function wrap(run: () => unknown | Promise<unknown>) {
  return async (): Promise<ActionResult> => {
    const result = await toResult(run);
    refresh();
    return { success: result.success, error: result.error };
  };
}

export async function replanAction(campaignId: string) {
  return wrap(() => replanCampaign(idSchema.parse(campaignId)))();
}

export async function approveAction(campaignId: string) {
  return wrap(() => approveCampaign(idSchema.parse(campaignId)))();
}

export async function activateAction(campaignId: string) {
  return wrap(() => activateCampaign(idSchema.parse(campaignId)))();
}

export async function pauseAction(campaignId: string) {
  return wrap(() => pauseCampaign(idSchema.parse(campaignId), "user", "Paused from Studio"))();
}

export async function syncAction(campaignId: string) {
  return wrap(() => enqueueJob("adSync", { campaignId: idSchema.parse(campaignId) }))();
}

export async function applyRecommendationAction(campaignId: string, recommendationId: string) {
  return wrap(() => applyRecommendation(idSchema.parse(campaignId), idSchema.parse(recommendationId), "user"))();
}

export async function dismissRecommendationAction(campaignId: string, recommendationId: string) {
  return wrap(() => setRecommendationStatus(idSchema.parse(campaignId), idSchema.parse(recommendationId), "rejected"))();
}

export async function deleteDraftAction(campaignId: string): Promise<ActionResult> {
  const result = await toResult(() => deleteCampaignDraft(idSchema.parse(campaignId)));
  if (!result.success) return { success: false, error: result.error };
  redirect(ROUTES.ads);
}
