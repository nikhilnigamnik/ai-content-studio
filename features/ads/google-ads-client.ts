import { z } from "zod";

import { GOOGLE_ADS_API_BASE } from "@/config/integrations";
import { getGoogleAccessToken } from "@/features/connections/google";
import { apiFetch } from "@/features/connections/service";
import { PermanentJobError } from "@/features/jobs/errors";
import { getSettings } from "@/features/settings/service";
import type { AdCampaign } from "@/lib/db-schema-platform";

import type { AdPlan } from "./schema";

export const MICROS = 1_000_000;

export function customerId(): string {
  const id = getSettings("integrations").google.adsCustomerId.replace(/-/g, "");
  if (!id) throw new PermanentJobError("Add the Google Ads customer ID in Settings > Connections");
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

export async function adsPost<T>(label: string, path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
  const response = await apiFetch(label, `${GOOGLE_ADS_API_BASE}/${path}`, { method: "POST", headers: await adsHeaders(), body: JSON.stringify(body) });
  return schema.parse(await response.json());
}

export function fitText(values: string[], max: number, min: number, limit: number): { text: string }[] {
  const unique = [...new Set(values.map((value) => value.trim()).filter((value) => value.length > 0 && value.length <= max))];
  if (unique.length < min) throw new Error(`Google needs at least ${min} lines of ad text up to ${max} characters`);
  return unique.slice(0, limit).map((text) => ({ text }));
}

export async function assertAccountCurrency(cid: string, currency: string): Promise<void> {
  const { results } = await adsPost(
    "Google Ads account",
    `customers/${cid}/googleAds:search`,
    { query: "SELECT customer.currency_code FROM customer" },
    z.object({ results: z.array(z.object({ customer: z.object({ currencyCode: z.string() }) })).default([]) }),
  );
  const accountCurrency = results[0]?.customer.currencyCode;
  if (accountCurrency && accountCurrency !== currency) {
    throw new Error(`The Google Ads account bills in ${accountCurrency} but the budget is in ${currency}. Change the currency in Settings > Limits.`);
  }
}

const suggestSchema = z.object({
  geoTargetConstantSuggestions: z.array(z.object({ geoTargetConstant: z.object({ resourceName: z.string() }) })).default([]),
});

export async function resolveLocations(plan: AdPlan): Promise<string[]> {
  const names = plan.targeting.cities;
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

export const mutateSchema = z.object({
  mutateOperationResponses: z.array(z.record(z.string(), z.object({ resourceName: z.string() }).optional())).default([]),
});

export function budgetOperation(resourceName: string, campaign: AdCampaign, name: string) {
  return {
    campaignBudgetOperation: {
      create: {
        resourceName,
        name: `${name} budget ${campaign.id.slice(0, 8)}`,
        amountMicros: String(Math.round((campaign.dailyBudget ?? 0) * MICROS)),
        deliveryMethod: "STANDARD",
        explicitlyShared: false,
      },
    },
  };
}

// The end date is also set on Google, so the campaign stops there even if Studio is not running.
// A start date is only sent when it is in the future: Google rejects a start time in the past.
export function campaignDates(campaign: AdCampaign, today: string): Record<string, string> {
  return {
    ...(campaign.startDate > today ? { startDateTime: `${campaign.startDate} 00:00:00` } : {}),
    endDateTime: `${campaign.endDate} 23:59:59`,
  };
}

export function remoteIdsFrom(result: z.infer<typeof mutateSchema>) {
  const names = result.mutateOperationResponses.map((response) => Object.values(response)[0]?.resourceName ?? "");
  return {
    budgetResourceName: names.find((name) => name.includes("/campaignBudgets/")) ?? null,
    campaignId: names.find((name) => name.includes("/campaigns/")) ?? null,
    adSetIds: names.filter((name) => name.includes("/adGroups/")),
    adIds: names.filter((name) => name.includes("/adGroupAds/")),
  };
}
