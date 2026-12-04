import { formatISO } from "date-fns";
import { z } from "zod";

import type { AdCampaign } from "@/lib/db-schema-platform";

import {
  adsPost,
  assertAccountCurrency,
  budgetOperation,
  campaignDates,
  customerId,
  fitText,
  MICROS,
  mutateSchema,
  remoteIdsFrom,
  resolveLocations,
} from "./google-ads-client";
import type { AdRemoteIds, AdStats } from "./types";

const HEADLINE_MAX = 30;
const DESCRIPTION_MAX = 90;

// One atomic request with temporary negative IDs: budget, campaign (PAUSED), locations, ad group, keywords, responsive search ad
export async function createGoogleCampaign(campaign: AdCampaign): Promise<AdRemoteIds> {
  const plan = campaign.plan;
  if (!plan || !campaign.dailyBudget) throw new Error("The campaign has no plan");
  const cid = customerId();
  await assertAccountCurrency(cid, campaign.currency);
  const budget = `customers/${cid}/campaignBudgets/-1`;
  const campaignResource = `customers/${cid}/campaigns/-2`;
  const adGroup = `customers/${cid}/adGroups/-3`;
  const locations = await resolveLocations(plan);

  const operations = [
    budgetOperation(budget, campaign, plan.campaignName),
    {
      campaignOperation: {
        create: {
          resourceName: campaignResource,
          name: `${plan.campaignName} ${campaign.id.slice(0, 8)}`,
          status: "PAUSED",
          advertisingChannelType: "SEARCH",
          campaignBudget: budget,
          targetSpend: {},
          networkSettings: { targetGoogleSearch: true, targetSearchNetwork: true, targetContentNetwork: false },
          containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
          ...campaignDates(campaign, formatISO(new Date(), { representation: "date" })),
        },
      },
    },
    ...locations.map((geoTargetConstant) => ({
      campaignCriterionOperation: { create: { campaign: campaignResource, location: { geoTargetConstant } } },
    })),
    { adGroupOperation: { create: { resourceName: adGroup, name: plan.adSets[0]?.name ?? "Main", campaign: campaignResource, status: "ENABLED", type: "SEARCH_STANDARD" } } },
    ...plan.searchKeywords.slice(0, 20).map((text) => ({
      adGroupCriterionOperation: { create: { adGroup, status: "ENABLED", keyword: { text, matchType: "PHRASE" } } },
    })),
    {
      adGroupAdOperation: {
        create: {
          adGroup,
          status: "ENABLED",
          ad: {
            finalUrls: [campaign.landingUrl],
            responsiveSearchAd: {
              headlines: fitText([...plan.copy.headlines, plan.campaignName], HEADLINE_MAX, 3, 15),
              descriptions: fitText([...plan.copy.descriptions, ...plan.copy.primaryTexts], DESCRIPTION_MAX, 2, 4),
            },
          },
        },
      },
    },
  ];

  const result = await adsPost("Google Ads campaign", `customers/${cid}/googleAds:mutate`, { mutateOperations: operations }, mutateSchema);
  return remoteIdsFrom(result);
}

export async function setGoogleStatus(remote: AdRemoteIds, status: "ENABLED" | "PAUSED"): Promise<void> {
  if (!remote.campaignId) throw new Error("The campaign was not created on Google Ads");
  await adsPost(
    "Google Ads status change",
    `customers/${customerId()}/campaigns:mutate`,
    { operations: [{ update: { resourceName: remote.campaignId, status }, updateMask: "status" }] },
    z.unknown(),
  );
}

export async function setGoogleDailyBudget(remote: AdRemoteIds, dailyBudget: number): Promise<void> {
  if (!remote.budgetResourceName) throw new Error("The campaign budget was not created on Google Ads");
  await adsPost(
    "Google Ads budget change",
    `customers/${customerId()}/campaignBudgets:mutate`,
    { operations: [{ update: { resourceName: remote.budgetResourceName, amountMicros: String(Math.round(dailyBudget * MICROS)) }, updateMask: "amount_micros" }] },
    z.unknown(),
  );
}

const searchSchema = z.object({
  results: z
    .array(
      z.object({
        campaign: z.object({ status: z.string().optional() }).optional(),
        metrics: z
          .object({
            costMicros: z.string().optional(),
            impressions: z.string().optional(),
            clicks: z.string().optional(),
            ctr: z.number().optional(),
            averageCpc: z.number().optional(),
            conversions: z.number().optional(),
          })
          .optional(),
      }),
    )
    .default([]),
});

export async function fetchGoogleStats(remote: AdRemoteIds): Promise<AdStats> {
  if (!remote.campaignId) throw new Error("The campaign was not created on Google Ads");
  const query = `SELECT campaign.status, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.ctr, metrics.average_cpc, metrics.conversions FROM campaign WHERE campaign.resource_name = '${remote.campaignId}'`;
  const { results } = await adsPost("Google Ads report", `customers/${customerId()}/googleAds:search`, { query }, searchSchema);
  const row = results[0];
  return {
    spend: Number(row?.metrics?.costMicros ?? 0) / MICROS,
    impressions: Number(row?.metrics?.impressions ?? 0),
    clicks: Number(row?.metrics?.clicks ?? 0),
    reach: null,
    ctr: row?.metrics?.ctr !== undefined ? row.metrics.ctr * 100 : null,
    cpc: row?.metrics?.averageCpc !== undefined ? row.metrics.averageCpc / MICROS : null,
    conversions: row?.metrics?.conversions ?? null,
    status: row?.campaign?.status ?? null,
  };
}
