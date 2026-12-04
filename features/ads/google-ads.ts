import { z } from "zod";

import { GOOGLE_ADS_API_BASE } from "@/config/integrations";
import { getGoogleAccessToken } from "@/features/connections/google";
import { apiFetch } from "@/features/connections/service";
import { getSettings } from "@/features/settings/service";
import type { AdCampaign } from "@/lib/db-schema-platform";

import type { AdPlan } from "./schema";
import type { AdRemoteIds, AdStats } from "./types";

const HEADLINE_MAX = 30;
const DESCRIPTION_MAX = 90;
const MICROS = 1_000_000;

function customerId(): string {
  const id = getSettings("integrations").google.adsCustomerId.replace(/-/g, "");
  if (!id) throw new Error("Add the Google Ads customer ID in Settings > Connections");
  return id;
}

async function adsHeaders(): Promise<Record<string, string>> {
  const loginCustomerId = getSettings("integrations").google.adsLoginCustomerId.replace(/-/g, "");
  return {
    Authorization: `Bearer ${await getGoogleAccessToken()}`,
    "Content-Type": "application/json",
    ...(loginCustomerId ? { "login-customer-id": loginCustomerId } : {}),
  };
}

async function adsPost<T>(label: string, path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
  const response = await apiFetch(label, `${GOOGLE_ADS_API_BASE}/${path}`, { method: "POST", headers: await adsHeaders(), body: JSON.stringify(body) });
  return schema.parse(await response.json());
}

export function fitText(values: string[], max: number, min: number, limit: number): { text: string }[] {
  const unique = [...new Set(values.map((value) => value.trim()).filter((value) => value.length > 0 && value.length <= max))];
  if (unique.length < min) throw new Error(`Google needs at least ${min} lines of ad text up to ${max} characters`);
  return unique.slice(0, limit).map((text) => ({ text }));
}

const suggestSchema = z.object({
  geoTargetConstantSuggestions: z.array(z.object({ geoTargetConstant: z.object({ resourceName: z.string() }) })).default([]),
});

async function resolveLocations(plan: AdPlan): Promise<string[]> {
  const names = plan.targeting.cities.length > 0 ? plan.targeting.cities : [];
  const resources: string[] = [];
  for (const country of plan.targeting.countries.slice(0, 5)) {
    const { geoTargetConstantSuggestions } = await adsPost(
      "Google location search",
      "geoTargetConstants:suggest",
      { locale: "en", countryCode: country, locationNames: { names: names.length > 0 ? names : [country] } },
      suggestSchema,
    );
    resources.push(...geoTargetConstantSuggestions.map((item) => item.geoTargetConstant.resourceName));
  }
  return [...new Set(resources)].slice(0, 20);
}

const mutateSchema = z.object({
  mutateOperationResponses: z.array(z.record(z.string(), z.object({ resourceName: z.string() }).optional())).default([]),
});

// One atomic request with temporary negative IDs: budget, campaign (PAUSED), locations, ad group, keywords, responsive search ad
export async function createGoogleCampaign(campaign: AdCampaign): Promise<AdRemoteIds> {
  const plan = campaign.plan;
  if (!plan || !campaign.dailyBudget) throw new Error("The campaign has no plan");
  const cid = customerId();
  const { results } = await adsPost("Google Ads account", `customers/${cid}/googleAds:search`, { query: "SELECT customer.currency_code FROM customer" }, z.object({ results: z.array(z.object({ customer: z.object({ currencyCode: z.string() }) })).default([]) }));
  const accountCurrency = results[0]?.customer.currencyCode;
  if (accountCurrency && accountCurrency !== campaign.currency) {
    throw new Error(`The Google Ads account bills in ${accountCurrency} but the budget is in ${campaign.currency}. Change the currency in Settings > Limits.`);
  }
  const budget = `customers/${cid}/campaignBudgets/-1`;
  const campaignResource = `customers/${cid}/campaigns/-2`;
  const adGroup = `customers/${cid}/adGroups/-3`;
  const locations = await resolveLocations(plan);

  const operations = [
    {
      campaignBudgetOperation: {
        create: { resourceName: budget, name: `${plan.campaignName} budget ${campaign.id.slice(0, 8)}`, amountMicros: String(Math.round(campaign.dailyBudget * MICROS)), deliveryMethod: "STANDARD", explicitlyShared: false },
      },
    },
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
  const names = result.mutateOperationResponses.map((response) => Object.values(response)[0]?.resourceName ?? "");
  return {
    budgetResourceName: names[0] || null,
    campaignId: names[1] || null,
    adSetIds: names.filter((name) => name.includes("/adGroups/")),
    adIds: names.filter((name) => name.includes("/adGroupAds/")),
  };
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
