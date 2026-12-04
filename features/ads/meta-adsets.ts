import { z } from "zod";

import { metaGet, metaPost } from "@/features/connections/meta";
import type { AdCampaign } from "@/lib/db-schema-platform";

import { validAdSetShares } from "./limits";
import { conversionsFrom, toMinorUnits } from "./meta-ads";
import type { AdRemoteIds, AdSetStats } from "./types";

const adSetInsightsSchema = z.object({
  data: z
    .array(
      z.object({
        adset_id: z.string(),
        adset_name: z.string().optional(),
        spend: z.string().optional(),
        impressions: z.string().optional(),
        clicks: z.string().optional(),
        ctr: z.string().optional(),
        cpc: z.string().optional(),
        actions: z.array(z.object({ action_type: z.string(), value: z.string() })).optional(),
      }),
    )
    .default([]),
});

const successSchema = z.object({ success: z.boolean() });

export async function fetchMetaAdSetStats(remote: AdRemoteIds): Promise<AdSetStats[]> {
  if (!remote.campaignId) return [];
  const { data } = await metaGet(
    "Meta ad set insights",
    `${remote.campaignId}/insights`,
    { level: "adset", fields: "adset_id,adset_name,spend,impressions,clicks,ctr,cpc,actions", date_preset: "maximum" },
    adSetInsightsSchema,
  );
  const optional = (value: string | undefined) => (value === undefined ? null : Number(value));
  return data.map((row) => ({
    adSetId: row.adset_id,
    name: row.adset_name ?? row.adset_id,
    spend: optional(row.spend) ?? 0,
    impressions: optional(row.impressions) ?? 0,
    clicks: optional(row.clicks) ?? 0,
    ctr: optional(row.ctr),
    cpc: optional(row.cpc),
    conversions: conversionsFrom(row.actions),
  }));
}

// Moves the daily budget between ad sets; a share of 0 pauses that ad set
export async function setMetaAdSetShares(campaign: AdCampaign, shares: number[]): Promise<void> {
  const remote = campaign.remoteIds;
  if (!remote || !campaign.dailyBudget) throw new Error("The campaign was not created on Meta");
  const checked = validAdSetShares(shares, remote.adSetIds.length);
  if (!checked) throw new Error("The new split must cover every ad set and keep at least one running");
  const isRunning = campaign.status === "active";
  for (const [index, adSetId] of remote.adSetIds.entries()) {
    const share = checked[index];
    const values =
      share > 0
        ? { daily_budget: toMinorUnits(campaign.dailyBudget * share, campaign.currency), status: isRunning ? "ACTIVE" : "PAUSED" }
        : { status: "PAUSED" };
    await metaPost("Meta ad set change", adSetId, values, successSchema);
  }
}
