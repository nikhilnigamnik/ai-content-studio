import { differenceInCalendarDays, parseISO } from "date-fns";

import type { AdLimits } from "@/features/settings/schema";

export function campaignDays(startDate: string, endDate: string): number {
  return Math.max(1, differenceInCalendarDays(parseISO(endDate), parseISO(startDate)));
}

// Hard caps applied in code, whatever Claude proposes: never above the per-day cap, the per-campaign cap or the even daily share of the total
export function capDailyBudget(proposed: number, totalBudget: number, days: number, limits: AdLimits): number {
  const cap = Math.min(limits.maxDailyBudget, totalBudget / days);
  return Math.max(0, Math.floor(Math.min(proposed > 0 ? proposed : cap, cap)));
}

export function assertTotalBudget(totalBudget: number, limits: AdLimits): void {
  if (totalBudget > limits.maxCampaignBudget) {
    throw new Error(`The total budget is above your cap of ${limits.maxCampaignBudget} ${limits.currency}. Lower it or raise the cap in Settings.`);
  }
}

export function normaliseShares(shares: number[]): number[] {
  const positive = shares.map((share) => (Number.isFinite(share) && share > 0 ? share : 0));
  const total = positive.reduce((sum, share) => sum + share, 0);
  if (total === 0) return shares.map(() => 1 / shares.length);
  return positive.map((share) => share / total);
}

// Checks a proposed split: one share per ad set, at least one ad set left running
export function validAdSetShares(shares: number[] | null | undefined, adSetCount: number): number[] | null {
  if (!shares || shares.length !== adSetCount || adSetCount < 2) return null;
  if (!shares.some((share) => Number.isFinite(share) && share > 0)) return null;
  return normaliseShares(shares);
}

export function spendPercent(spend: number, totalBudget: number): number {
  return totalBudget > 0 ? (spend / totalBudget) * 100 : 0;
}
