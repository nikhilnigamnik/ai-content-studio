import { randomUUID } from "node:crypto";

import { isAfter, parseISO } from "date-fns";

import { CLAUDE_TASKS } from "@/config/ai";
import { recordAudit, type AuditActor } from "@/features/audit/service";
import { getSettings } from "@/features/settings/service";
import { requestStructured, textBlock } from "@/lib/claude";
import type { AdCampaign } from "@/lib/db-schema-platform";
import { createLogger } from "@/lib/logger";

import { createGoogleCampaign, fetchGoogleStats, setGoogleDailyBudget, setGoogleStatus } from "./google-ads";
import { createDemandGenCampaign } from "./google-video-ads";
import { campaignDays, capDailyBudget, spendPercent, validAdSetShares } from "./limits";
import { fetchMetaAdSetStats, setMetaAdSetShares } from "./meta-adsets";
import { createMetaCampaign, fetchMetaStats, setMetaDailyBudget, setMetaStatus } from "./meta-ads";
import { adOptimisationSchema } from "./schema";
import { getCampaign, listCampaigns, updateCampaign } from "./service";
import type { AdRecommendation, AdStats } from "./types";

const log = createLogger("ads");
const MIN_IMPRESSIONS_FOR_ADVICE = 1000;

export async function handleAdCreate(campaignId: string): Promise<void> {
  const campaign = getCampaign(campaignId);
  if (campaign.status !== "creating") return;
  const remoteIds =
    campaign.platform === "meta"
      ? await createMetaCampaign(campaign)
      : campaign.platform === "youtube"
        ? await createDemandGenCampaign(campaign)
        : await createGoogleCampaign(campaign);
  updateCampaign(campaignId, { remoteIds, status: "paused", error: null });
  recordAudit("system", "ad.created_paused", campaignId, { platform: campaign.platform, remoteCampaignId: remoteIds.campaignId });
}

function pausedAdSetIds(campaign: AdCampaign): string[] {
  const shares = campaign.plan?.adSets.map((adSet) => adSet.budgetShare) ?? [];
  return (campaign.remoteIds?.adSetIds ?? []).filter((_, index) => shares[index] === 0);
}

async function rebalanceAdSets(campaign: AdCampaign, shares: number[], actor: AuditActor): Promise<void> {
  if (campaign.platform !== "meta" || !campaign.plan) throw new Error("Only Meta campaigns split budget by ad set");
  const checked = validAdSetShares(shares, campaign.remoteIds?.adSetIds.length ?? 0);
  if (!checked) throw new Error("The new split must cover every ad set and keep at least one running");
  await setMetaAdSetShares(campaign, checked);
  const from = campaign.plan.adSets.map((adSet) => adSet.budgetShare);
  updateCampaign(campaign.id, { plan: { ...campaign.plan, adSets: campaign.plan.adSets.map((adSet, index) => ({ ...adSet, budgetShare: checked[index] ?? 0 })) } });
  recordAudit(actor, "ad.adsets_rebalanced", campaign.id, { from, to: checked });
}

async function setRemoteStatus(campaign: AdCampaign, isActive: boolean): Promise<void> {
  const remote = campaign.remoteIds;
  if (!remote) throw new Error("This campaign has not been created on the platform yet");
  if (campaign.platform === "meta") await setMetaStatus(remote, isActive ? "ACTIVE" : "PAUSED", pausedAdSetIds(campaign));
  else await setGoogleStatus(remote, isActive ? "ENABLED" : "PAUSED");
}

export async function activateCampaign(campaignId: string): Promise<void> {
  const campaign = getCampaign(campaignId);
  if (campaign.status !== "paused") throw new Error("Only a paused campaign can be started");
  if (campaign.stats && campaign.stats.spend >= campaign.totalBudget) throw new Error("This campaign has already spent its total budget");
  if (isAfter(new Date(), parseISO(`${campaign.endDate}T23:59:59`))) throw new Error("This campaign's end date has passed");
  await setRemoteStatus(campaign, true);
  updateCampaign(campaignId, { status: "active" });
  recordAudit("user", "ad.activated", campaignId, { dailyBudget: campaign.dailyBudget, totalBudget: campaign.totalBudget, currency: campaign.currency });
}

export async function pauseCampaign(campaignId: string, actor: AuditActor, reason: string): Promise<void> {
  const campaign = getCampaign(campaignId);
  await setRemoteStatus(campaign, false);
  updateCampaign(campaignId, { status: "paused" });
  recordAudit(actor, "ad.paused", campaignId, { reason });
}

async function setDailyBudget(campaign: AdCampaign, requested: number, actor: AuditActor): Promise<number> {
  const limits = getSettings("adLimits");
  const budget = capDailyBudget(requested, campaign.totalBudget, campaignDays(campaign.startDate, campaign.endDate), limits);
  if (!campaign.remoteIds) throw new Error("This campaign has not been created on the platform yet");
  if (campaign.platform === "meta") await setMetaDailyBudget(campaign, budget);
  else await setGoogleDailyBudget(campaign.remoteIds, budget);
  updateCampaign(campaign.id, { dailyBudget: budget });
  recordAudit(actor, "ad.budget_changed", campaign.id, { from: campaign.dailyBudget, to: budget, requested });
  return budget;
}

export async function applyRecommendation(campaignId: string, recommendationId: string, actor: AuditActor): Promise<void> {
  const campaign = getCampaign(campaignId);
  const recommendation = campaign.recommendations.find((item) => item.id === recommendationId);
  if (!recommendation || recommendation.status !== "pending") throw new Error("This recommendation is no longer open");
  if (recommendation.action === "pause") await pauseCampaign(campaignId, actor, recommendation.reason);
  if (recommendation.action === "resume") await activateCampaign(campaignId);
  if (recommendation.action === "set_daily_budget" && recommendation.dailyBudget) await setDailyBudget(campaign, recommendation.dailyBudget, actor);
  if (recommendation.action === "rebalance_ad_sets" && recommendation.adSetShares) await rebalanceAdSets(campaign, recommendation.adSetShares, actor);
  setRecommendationStatus(campaignId, recommendationId, "applied");
}

export function setRecommendationStatus(campaignId: string, recommendationId: string, status: AdRecommendation["status"]): void {
  const campaign = getCampaign(campaignId);
  updateCampaign(campaignId, {
    recommendations: campaign.recommendations.map((item) => (item.id === recommendationId ? { ...item, status } : item)),
  });
}

async function fetchStats(campaign: AdCampaign): Promise<AdStats | null> {
  if (!campaign.remoteIds?.campaignId) return null;
  if (campaign.platform !== "meta") return fetchGoogleStats(campaign.remoteIds);
  const [stats, adSets] = await Promise.all([fetchMetaStats(campaign.remoteIds), fetchMetaAdSetStats(campaign.remoteIds)]);
  return { ...stats, adSets };
}

// Ad sets in the order they were created, with their current share and results, for Claude
function adSetSummary(campaign: AdCampaign, stats: AdStats) {
  if (campaign.platform !== "meta" || !campaign.remoteIds || campaign.remoteIds.adSetIds.length < 2) return undefined;
  return campaign.remoteIds.adSetIds.map((adSetId, index) => ({
    position: index + 1,
    name: campaign.plan?.adSets[index]?.name ?? adSetId,
    budgetShare: campaign.plan?.adSets[index]?.budgetShare ?? null,
    results: stats.adSets?.find((adSet) => adSet.adSetId === adSetId) ?? null,
  }));
}

async function enforceLimits(campaign: AdCampaign, stats: AdStats): Promise<boolean> {
  const percent = spendPercent(stats.spend, campaign.totalBudget);
  const isPastEnd = isAfter(new Date(), parseISO(`${campaign.endDate}T23:59:59`));
  if (campaign.status === "active" && (percent >= 100 || isPastEnd)) {
    await pauseCampaign(campaign.id, "system", percent >= 100 ? "Total budget reached" : "End date passed");
    updateCampaign(campaign.id, { status: "completed" });
    return true;
  }
  const limits = getSettings("adLimits");
  if (percent >= limits.alertAtPercent && !campaign.alertSentAt) {
    updateCampaign(campaign.id, { alertSentAt: new Date() });
    recordAudit("system", "ad.spend_alert", campaign.id, { spend: stats.spend, totalBudget: campaign.totalBudget, percent: Math.round(percent) });
  }
  return false;
}

async function optimise(campaign: AdCampaign, stats: AdStats): Promise<void> {
  if (campaign.status !== "active" || stats.impressions < MIN_IMPRESSIONS_FOR_ADVICE) return;
  const limits = getSettings("adLimits");
  const advice = await requestStructured({
    task: CLAUDE_TASKS.adOptimise,
    label: "ad optimisation",
    system:
      "You manage a small business's ad spend carefully. Recommend at most one change, only when the numbers justify it. Prefer pausing waste over spending more. Never exceed the caps given. " +
      "When ad sets are listed and one clearly beats the others on cost per result after enough impressions, you may use rebalance_ad_sets: give a new share for every ad set in the order listed, 0 to pause a weak one, and keep at least one running.",
    content: [
      textBlock(
        JSON.stringify({
          campaign: { name: campaign.name, objective: campaign.plan?.objective, startDate: campaign.startDate, endDate: campaign.endDate },
          budget: { daily: campaign.dailyBudget, total: campaign.totalBudget, currency: campaign.currency, maxDaily: limits.maxDailyBudget },
          stats: { ...stats, adSets: undefined },
          adSets: adSetSummary(campaign, stats),
        }),
      ),
    ],
    schema: adOptimisationSchema,
  });
  updateCampaign(campaign.id, { report: advice.summary });
  const adSetShares = advice.action === "rebalance_ad_sets" ? validAdSetShares(advice.adSetShares, adSetSummary(campaign, stats)?.length ?? 0) : null;
  // A split for the wrong number of ad sets, or on a platform without ad set budgets, is dropped
  if (advice.action === "none" || (advice.action === "rebalance_ad_sets" && !adSetShares)) return;

  const recommendation: AdRecommendation = {
    id: randomUUID(),
    action: advice.action,
    dailyBudget: advice.dailyBudget,
    adSetShares,
    reason: advice.reason,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  const open = campaign.recommendations.map((item) => (item.status === "pending" ? { ...item, status: "dismissed" as const } : item));
  updateCampaign(campaign.id, { recommendations: [...open, recommendation] });
  recordAudit("ai", "ad.recommendation", campaign.id, { action: advice.action, dailyBudget: advice.dailyBudget, adSetShares, reason: advice.reason });
  if (limits.isAutoOptimiseEnabled) await applyRecommendation(campaign.id, recommendation.id, "ai");
}

export async function syncCampaign(campaignId: string): Promise<void> {
  const campaign = getCampaign(campaignId);
  const stats = await fetchStats(campaign);
  if (!stats) return;
  updateCampaign(campaignId, { stats, statsUpdatedAt: new Date() });
  const updated = getCampaign(campaignId);
  if (await enforceLimits(updated, stats)) return;
  await optimise(updated, stats);
}

export async function handleAdSync(campaignId?: string): Promise<void> {
  const campaigns = campaignId ? [getCampaign(campaignId)] : listCampaigns(["active", "paused"]);
  for (const campaign of campaigns) {
    try {
      await syncCampaign(campaign.id);
    } catch (error) {
      log.warn(`Sync for campaign ${campaign.id} failed: ${error instanceof Error ? error.message : String(error)}`);
      if (campaignId) throw error;
    }
  }
}
