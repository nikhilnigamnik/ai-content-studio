import fs from "node:fs/promises";
import path from "node:path";

import { and, desc, eq, isNotNull } from "drizzle-orm";
import { formatISO } from "date-fns";

import { DEMAND_GEN_LOGO_MAX_BYTES, DEMAND_GEN_LOGO_SIZE, DEMAND_GEN_TEXT } from "@/config/ads";
import { DATA_PATHS } from "@/config/paths";
import { PermanentJobError } from "@/features/jobs/errors";
import { getSettings } from "@/features/settings/service";
import { db } from "@/lib/db";
import { posts, type AdCampaign } from "@/lib/db-schema-platform";
import { env } from "@/lib/env";
import { fileExists } from "@/lib/files";
import { runCommand } from "@/lib/process";

import { adsPost, assertAccountCurrency, budgetOperation, campaignDates, customerId, fitText, mutateSchema, remoteIdsFrom, resolveLocations } from "./google-ads-client";
import type { AdRemoteIds } from "./types";

// Demand Gen plays a video that is already on YouTube, so the edit must have been published there first
export function youtubeVideoIdForEdit(editId: string): string | null {
  const post = db
    .select({ remoteId: posts.remoteId })
    .from(posts)
    .where(and(eq(posts.editId, editId), eq(posts.platform, "youtube"), eq(posts.status, "published"), isNotNull(posts.remoteId)))
    .orderBy(desc(posts.publishedAt))
    .get();
  return post?.remoteId ?? null;
}

// Square JPEG on white: Google wants a 1:1 logo under 150 KB, and a transparent PNG would turn black
export async function squareLogo(logoPath: string, campaignId: string): Promise<string> {
  const output = path.join(DATA_PATHS.work, "ads", `${campaignId}-logo.jpg`);
  await fs.mkdir(path.dirname(output), { recursive: true });
  const size = DEMAND_GEN_LOGO_SIZE;
  await runCommand(env.FFMPEG_PATH, [
    "-y",
    "-f", "lavfi",
    "-i", `color=white:s=${size}x${size}`,
    "-i", logoPath,
    "-filter_complex", `[1]scale=${size - 48}:${size - 48}:force_original_aspect_ratio=decrease[logo];[0][logo]overlay=(W-w)/2:(H-h)/2`,
    "-frames:v", "1",
    "-q:v", "3",
    output,
  ]);
  const { size: bytes } = await fs.stat(output);
  if (bytes > DEMAND_GEN_LOGO_MAX_BYTES) throw new Error("The brand logo is too detailed for Google's 150 KB logo limit. Use a simpler logo file.");
  return output;
}

function businessName(): string {
  const name = getSettings("brandVoice").businessName.trim();
  if (!name) throw new PermanentJobError("Add the business name in Settings > Brand voice");
  const { max } = DEMAND_GEN_TEXT.businessName;
  if (name.length > max) throw new Error(`Google allows ${max} characters for the business name. Shorten it in Settings > Brand voice.`);
  return name;
}

// One atomic request: budget, Demand Gen campaign (PAUSED), YouTube-only ad group with locations, video and logo assets, video ad
export async function createDemandGenCampaign(campaign: AdCampaign): Promise<AdRemoteIds> {
  const plan = campaign.plan;
  if (!plan || !campaign.dailyBudget) throw new Error("The campaign has no plan");
  if (!campaign.editId) throw new Error("YouTube ads need a video. Choose a final edit as the creative.");
  const videoId = youtubeVideoIdForEdit(campaign.editId);
  if (!videoId) throw new Error("Publish this edit to YouTube first. Google plays the ad from the YouTube video.");
  const logoPath = getSettings("brandKit").logoPath;
  if (!logoPath || !(await fileExists(logoPath))) throw new PermanentJobError("Add a logo file in Settings > Brand kit. Google requires one for video ads.");
  const name = businessName();

  const cid = customerId();
  await assertAccountCurrency(cid, campaign.currency);
  const logo = await fs.readFile(await squareLogo(logoPath, campaign.id));
  const locations = await resolveLocations(plan);

  const budget = `customers/${cid}/campaignBudgets/-1`;
  const campaignResource = `customers/${cid}/campaigns/-2`;
  const adGroup = `customers/${cid}/adGroups/-3`;
  const videoAsset = `customers/${cid}/assets/-4`;
  const logoAsset = `customers/${cid}/assets/-5`;
  const { headline, longHeadline, description } = DEMAND_GEN_TEXT;

  const operations = [
    budgetOperation(budget, campaign, plan.campaignName),
    {
      campaignOperation: {
        create: {
          resourceName: campaignResource,
          name: `${plan.campaignName} ${campaign.id.slice(0, 8)}`,
          status: "PAUSED",
          advertisingChannelType: "DEMAND_GEN",
          campaignBudget: budget,
          // Maximize clicks: conversion-based bidding needs conversion tracking, which Studio does not set up
          targetSpend: {},
          containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
          ...campaignDates(campaign, formatISO(new Date(), { representation: "date" })),
        },
      },
    },
    {
      adGroupOperation: {
        create: {
          resourceName: adGroup,
          name: plan.adSets[0]?.name ?? "Main",
          campaign: campaignResource,
          status: "ENABLED",
          demandGenAdGroupSettings: {
            channelControls: {
              selectedChannels: { gmail: false, discover: false, display: false, youtubeInFeed: true, youtubeInStream: true, youtubeShorts: true },
            },
          },
        },
      },
    },
    // Demand Gen sets location targeting on the ad group, not the campaign
    ...locations.map((geoTargetConstant) => ({
      adGroupCriterionOperation: { create: { adGroup, location: { geoTargetConstant } } },
    })),
    { assetOperation: { create: { resourceName: videoAsset, name: `${plan.campaignName} video ${campaign.id.slice(0, 8)}`, youtubeVideoAsset: { youtubeVideoId: videoId } } } },
    { assetOperation: { create: { resourceName: logoAsset, name: `${name} logo ${campaign.id.slice(0, 8)}`, imageAsset: { data: logo.toString("base64") } } } },
    {
      adGroupAdOperation: {
        create: {
          adGroup,
          status: "ENABLED",
          ad: {
            name: plan.campaignName,
            finalUrls: [campaign.landingUrl],
            demandGenVideoResponsiveAd: {
              videos: [{ asset: videoAsset }],
              logoImages: [{ asset: logoAsset }],
              headlines: fitText([...plan.copy.headlines, plan.campaignName], headline.max, 1, headline.count),
              longHeadlines: fitText([...plan.copy.primaryTexts, ...plan.copy.descriptions], longHeadline.max, 1, longHeadline.count),
              descriptions: fitText([...plan.copy.descriptions, ...plan.copy.primaryTexts], description.max, 1, description.count),
              businessName: { text: name },
            },
          },
        },
      },
    },
  ];

  const result = await adsPost("Google Demand Gen campaign", `customers/${cid}/googleAds:mutate`, { mutateOperations: operations }, mutateSchema);
  return remoteIdsFrom(result);
}
