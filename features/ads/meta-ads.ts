import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

import { z } from "zod";

import { AD_VIDEO_POLL_INTERVAL_MS, META_CITY_RADIUS_KM, ZERO_DECIMAL_CURRENCIES } from "@/config/integrations";
import { DATA_PATHS } from "@/config/paths";
import { adAccountPath, idSchema, metaGet, metaPost, metaPostForm, requireMetaId } from "@/features/connections/meta";
import { getEdit } from "@/features/edit-plan/service";
import { currentVersion, getImage } from "@/features/images/service";
import { pollUntil } from "@/features/publishing/poll";
import { listThumbnails } from "@/features/thumbnails/service";
import type { AdCampaign } from "@/lib/db-schema-platform";
import { env } from "@/lib/env";
import { runCommand } from "@/lib/process";

import type { AdPlan } from "./schema";
import type { AdRemoteIds, AdStats } from "./types";

const OBJECTIVES: Record<AdPlan["objective"], string> = {
  awareness: "OUTCOME_AWARENESS",
  traffic: "OUTCOME_TRAFFIC",
  engagement: "OUTCOME_ENGAGEMENT",
  // Lead forms need extra setup, so "leads" sends people to the landing page
  leads: "OUTCOME_TRAFFIC",
};

export function toMinorUnits(amount: number, currency: string): number {
  return Math.round(ZERO_DECIMAL_CURRENCIES.includes(currency) ? amount : amount * 100);
}

export function fromMinorUnits(amount: number, currency: string): number {
  return ZERO_DECIMAL_CURRENCIES.includes(currency) ? amount : amount / 100;
}

function optimisation(objective: AdPlan["objective"], isVideo: boolean): Record<string, string> {
  if (objective === "awareness") return { optimization_goal: "REACH" };
  if (objective === "engagement") {
    return isVideo ? { optimization_goal: "THRUPLAY", destination_type: "ON_VIDEO" } : { optimization_goal: "POST_ENGAGEMENT", destination_type: "ON_POST" };
  }
  return { optimization_goal: "LINK_CLICKS", destination_type: "WEBSITE" };
}

const searchSchema = z.object({ data: z.array(z.object({ id: z.string().optional(), key: z.string().optional(), name: z.string() })).default([]) });

async function resolveInterests(names: string[]): Promise<{ id: string; name: string }[]> {
  const found: { id: string; name: string }[] = [];
  for (const name of names.slice(0, 10)) {
    const { data } = await metaGet("Meta interest search", "search", { type: "adinterest", q: name, limit: 1 }, searchSchema);
    if (data[0]?.id) found.push({ id: data[0].id, name: data[0].name });
  }
  return found;
}

async function resolveCities(names: string[]): Promise<{ key: string; radius: number; distance_unit: string }[]> {
  const found: { key: string; radius: number; distance_unit: string }[] = [];
  for (const name of names.slice(0, 20)) {
    const { data } = await metaGet("Meta city search", "search", { type: "adgeolocation", q: name, location_types: ["city"], limit: 1 }, searchSchema);
    if (data[0]?.key) found.push({ key: data[0].key, radius: META_CITY_RADIUS_KM, distance_unit: "kilometer" });
  }
  return found;
}

async function uploadImageHash(imagePath: string): Promise<string> {
  const bytes = await fsp.readFile(imagePath);
  const result = await metaPost(
    "Meta ad image upload",
    `${adAccountPath()}/adimages`,
    { bytes: bytes.toString("base64") },
    z.object({ images: z.record(z.string(), z.object({ hash: z.string() })) }),
  );
  const hash = Object.values(result.images)[0]?.hash;
  if (!hash) throw new Error("Meta did not return an image hash");
  return hash;
}

async function uploadVideo(videoPath: string, name: string): Promise<string> {
  const form = new FormData();
  form.set("name", name);
  form.set("source", await fs.openAsBlob(videoPath, { type: "video/mp4" }), path.basename(videoPath));
  const { id } = await metaPostForm("Meta ad video upload", `${adAccountPath()}/advideos`, form, idSchema);
  await pollUntil(
    "Meta ad video",
    async () => {
      const { status } = await metaGet("Meta video status", id, { fields: "status" }, z.object({ status: z.object({ video_status: z.string() }) }));
      if (status.video_status === "error" || status.video_status === "expired") throw new Error("Meta could not process the ad video");
      return status.video_status === "ready" ? true : null;
    },
    { intervalMs: AD_VIDEO_POLL_INTERVAL_MS },
  );
  return id;
}

async function videoCover(campaign: AdCampaign, videoPath: string): Promise<string> {
  const thumbnail = campaign.editId ? listThumbnails(campaign.editId)[0] : undefined;
  if (thumbnail) return thumbnail.path;
  const cover = path.join(DATA_PATHS.work, "ads", `${campaign.id}-cover.jpg`);
  await fsp.mkdir(path.dirname(cover), { recursive: true });
  await runCommand(env.FFMPEG_PATH, ["-y", "-ss", "1", "-i", videoPath, "-frames:v", "1", "-q:v", "2", cover]);
  return cover;
}

async function createCreative(campaign: AdCampaign, plan: AdPlan): Promise<string> {
  const pageId = requireMetaId("pageId", "Facebook Page ID");
  const instagramUserId = requireMetaId("instagramUserId", "Instagram business account ID");
  const cta = { type: plan.copy.callToAction, value: { link: campaign.landingUrl } };
  const message = plan.copy.primaryTexts[0] ?? "";
  const headline = plan.copy.headlines[0] ?? campaign.name;

  let spec: Record<string, unknown>;
  if (campaign.editId) {
    const edit = getEdit(campaign.editId);
    if (!edit.outputPath) throw new Error("The chosen edit has not been rendered");
    const videoId = await uploadVideo(edit.outputPath, campaign.name);
    const imageHash = await uploadImageHash(await videoCover(campaign, edit.outputPath));
    spec = { page_id: pageId, instagram_user_id: instagramUserId, video_data: { video_id: videoId, image_hash: imageHash, message, title: headline, call_to_action: cta } };
  } else if (campaign.imageId) {
    const imageHash = await uploadImageHash(currentVersion(getImage(campaign.imageId)).path);
    spec = {
      page_id: pageId,
      instagram_user_id: instagramUserId,
      link_data: { image_hash: imageHash, link: campaign.landingUrl, message, name: headline, description: plan.copy.descriptions[0], call_to_action: cta },
    };
  } else {
    throw new Error("Choose a video or image for the ad");
  }
  const { id } = await metaPost("Meta ad creative", `${adAccountPath()}/adcreatives`, { name: campaign.name, object_story_spec: spec }, idSchema);
  return id;
}

export async function createMetaCampaign(campaign: AdCampaign): Promise<AdRemoteIds> {
  const plan = campaign.plan;
  if (!plan || !campaign.dailyBudget) throw new Error("The campaign has no plan");
  const account = await metaGet("Ad account", adAccountPath(), { fields: "currency,account_status" }, z.object({ currency: z.string(), account_status: z.number() }));
  if (account.currency !== campaign.currency) {
    throw new Error(`The ad account bills in ${account.currency} but the budget is in ${campaign.currency}. Change the currency in Settings > Limits.`);
  }
  if (account.account_status !== 1) throw new Error(`The ad account is not active (status ${account.account_status})`);

  const remote: AdRemoteIds = { campaignId: null, adSetIds: [], adIds: [] };
  const created = await metaPost(
    "Meta campaign",
    `${adAccountPath()}/campaigns`,
    {
      name: plan.campaignName,
      objective: OBJECTIVES[plan.objective],
      status: "PAUSED",
      special_ad_categories: [],
      buying_type: "AUCTION",
      is_adset_budget_sharing_enabled: false,
    },
    idSchema,
  );
  remote.campaignId = created.id;

  const pageId = requireMetaId("pageId", "Facebook Page ID");
  const cities = await resolveCities(plan.targeting.cities);
  const creativeId = await createCreative(campaign, plan);
  const genders = plan.targeting.genders === "male" ? [1] : plan.targeting.genders === "female" ? [2] : undefined;

  for (const adSet of plan.adSets) {
    const interests = await resolveInterests(adSet.interests);
    const targeting = {
      geo_locations: cities.length > 0 ? { cities, location_types: ["home", "recent"] } : { countries: plan.targeting.countries },
      age_min: plan.targeting.ageMin,
      age_max: plan.targeting.ageMax,
      ...(genders ? { genders } : {}),
      ...(interests.length > 0 ? { flexible_spec: [{ interests }] } : {}),
      targeting_automation: { advantage_audience: 0 },
    };
    const set = await metaPost(
      "Meta ad set",
      `${adAccountPath()}/adsets`,
      {
        name: `${plan.campaignName} - ${adSet.name}`,
        campaign_id: created.id,
        daily_budget: toMinorUnits(campaign.dailyBudget * adSet.budgetShare, campaign.currency),
        billing_event: "IMPRESSIONS",
        bid_strategy: "LOWEST_COST_WITHOUT_CAP",
        ...optimisation(plan.objective, Boolean(campaign.editId)),
        promoted_object: plan.objective === "awareness" || plan.objective === "engagement" ? { page_id: pageId } : undefined,
        start_time: `${campaign.startDate}T00:00:00`,
        end_time: `${campaign.endDate}T23:59:00`,
        status: "PAUSED",
        targeting,
      },
      idSchema,
    );
    remote.adSetIds.push(set.id);
    const ad = await metaPost(
      "Meta ad",
      `${adAccountPath()}/ads`,
      { name: `${plan.campaignName} - ${adSet.name}`, adset_id: set.id, creative: { creative_id: creativeId }, status: "PAUSED" },
      idSchema,
    );
    remote.adIds.push(ad.id);
  }
  return remote;
}

export async function setMetaStatus(remote: AdRemoteIds, status: "ACTIVE" | "PAUSED", pausedAdSetIds: string[] = []): Promise<void> {
  if (!remote.campaignId) throw new Error("The campaign was not created on Meta");
  // Ad sets and ads were created paused too, so activating turns on every level except ad sets paused for poor results
  const adSetIds = remote.adSetIds.filter((id) => !pausedAdSetIds.includes(id));
  const ids = status === "ACTIVE" ? [...remote.adIds, ...adSetIds, remote.campaignId] : [remote.campaignId];
  for (const id of ids) await metaPost("Meta status change", id, { status }, z.object({ success: z.boolean() }));
}

export async function setMetaDailyBudget(campaign: AdCampaign, dailyBudget: number): Promise<void> {
  const plan = campaign.plan;
  const remote = campaign.remoteIds;
  if (!plan || !remote) throw new Error("The campaign was not created on Meta");
  for (const [index, adSetId] of remote.adSetIds.entries()) {
    const share = plan.adSets[index]?.budgetShare ?? 1 / remote.adSetIds.length;
    if (share <= 0) continue;
    await metaPost("Meta budget change", adSetId, { daily_budget: toMinorUnits(dailyBudget * share, campaign.currency) }, z.object({ success: z.boolean() }));
  }
}

const insightsSchema = z.object({
  data: z
    .array(
      z.object({
        spend: z.string().optional(),
        impressions: z.string().optional(),
        clicks: z.string().optional(),
        reach: z.string().optional(),
        ctr: z.string().optional(),
        cpc: z.string().optional(),
        actions: z.array(z.object({ action_type: z.string(), value: z.string() })).optional(),
      }),
    )
    .default([]),
});

// Meta reports many action types; these are the ones that count as a result for a small business
export function conversionsFrom(actions: { action_type: string; value: string }[] | undefined): number | null {
  if (!actions) return null;
  return actions.filter((action) => /lead|purchase|complete_registration|landing_page_view/.test(action.action_type)).reduce((sum, action) => sum + Number(action.value), 0);
}

export async function fetchMetaStats(remote: AdRemoteIds): Promise<AdStats> {
  if (!remote.campaignId) throw new Error("The campaign was not created on Meta");
  const [{ data }, status] = await Promise.all([
    metaGet("Meta insights", `${remote.campaignId}/insights`, { fields: "spend,impressions,clicks,reach,ctr,cpc,actions", date_preset: "maximum" }, insightsSchema),
    metaGet("Meta campaign status", remote.campaignId, { fields: "effective_status" }, z.object({ effective_status: z.string().optional() })),
  ]);
  const row = data[0];
  const number = (value: string | undefined) => (value === undefined ? null : Number(value));
  const conversions = conversionsFrom(row?.actions);
  return {
    spend: number(row?.spend) ?? 0,
    impressions: number(row?.impressions) ?? 0,
    clicks: number(row?.clicks) ?? 0,
    reach: number(row?.reach),
    ctr: number(row?.ctr),
    cpc: number(row?.cpc),
    conversions: conversions ?? null,
    status: status.effective_status ?? null,
  };
}
