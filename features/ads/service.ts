import { randomUUID } from "node:crypto";

import { desc, eq, inArray } from "drizzle-orm";

import { recordAudit } from "@/features/audit/service";
import { enqueueJob } from "@/features/jobs/service";
import { getSettings } from "@/features/settings/service";
import { db } from "@/lib/db";
import { adCampaigns, type AdCampaign } from "@/lib/db-schema-platform";

import { youtubeVideoIdForEdit } from "./google-video-ads";
import { assertTotalBudget } from "./limits";
import type { AdBrief } from "./schema";

export function getCampaign(id: string): AdCampaign {
  const campaign = db.select().from(adCampaigns).where(eq(adCampaigns.id, id)).get();
  if (!campaign) throw new Error(`Campaign ${id} not found`);
  return campaign;
}

export function listCampaigns(statuses?: AdCampaign["status"][]): AdCampaign[] {
  const query = db.select().from(adCampaigns);
  return (statuses ? query.where(inArray(adCampaigns.status, statuses)) : query).orderBy(desc(adCampaigns.createdAt)).all();
}

export function updateCampaign(id: string, values: Partial<Omit<AdCampaign, "id" | "createdAt">>): void {
  db.update(adCampaigns)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(adCampaigns.id, id))
    .run();
}

interface CreativeChoice {
  editId: string | null;
  imageId: string | null;
  // Claude picks from the library when it plans the campaign
  isAuto: boolean;
}

export function createCampaignFromBrief(brief: AdBrief, creative: CreativeChoice): string {
  const limits = getSettings("adLimits");
  assertTotalBudget(brief.totalBudget, limits);
  if (brief.platform === "youtube" && !creative.isAuto) {
    if (!creative.editId) throw new Error("YouTube ads need a video. Choose a final edit as the creative.");
    if (!youtubeVideoIdForEdit(creative.editId)) throw new Error("Publish this edit to YouTube first. Google plays the ad from the YouTube video.");
  }
  const id = randomUUID();
  const briefText = [
    `Goal: ${brief.goal}`,
    `Location: ${brief.location}`,
    brief.audience && `Audience: ${brief.audience}`,
  ]
    .filter(Boolean)
    .join("\n");
  db.insert(adCampaigns)
    .values({
      id,
      platform: brief.platform,
      name: brief.goal.slice(0, 60),
      brief: briefText,
      currency: limits.currency,
      totalBudget: brief.totalBudget,
      startDate: brief.startDate,
      endDate: brief.endDate,
      landingUrl: brief.landingUrl,
      editId: creative.editId,
      imageId: creative.imageId,
    })
    .run();
  enqueueJob("adPlan", { campaignId: id });
  recordAudit("user", "ad.brief_created", id, { platform: brief.platform, totalBudget: brief.totalBudget, currency: limits.currency });
  return id;
}

export function replanCampaign(id: string): void {
  const campaign = getCampaign(id);
  if (campaign.status !== "draft" && campaign.status !== "failed") throw new Error("Only drafts can be planned again");
  updateCampaign(id, { status: "planning", error: null });
  enqueueJob("adPlan", { campaignId: id });
}

// Creates the campaign on the platform, everything PAUSED; nothing spends until the user activates it
export function approveCampaign(id: string): void {
  const campaign = getCampaign(id);
  if (campaign.status !== "draft" || !campaign.plan) throw new Error("Only a planned draft can be approved");
  updateCampaign(id, { status: "creating", error: null });
  enqueueJob("adCreate", { campaignId: id }, { maxAttempts: 1 });
  recordAudit("user", "ad.approved", id, { platform: campaign.platform, dailyBudget: campaign.dailyBudget, totalBudget: campaign.totalBudget });
}

export function deleteCampaignDraft(id: string): void {
  const campaign = getCampaign(id);
  if (campaign.remoteIds?.campaignId) throw new Error("This campaign exists on the platform. Pause it instead.");
  db.delete(adCampaigns).where(eq(adCampaigns.id, id)).run();
}
