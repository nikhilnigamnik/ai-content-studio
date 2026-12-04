export interface AdRemoteIds {
  campaignId: string | null;
  adSetIds: string[];
  adIds: string[];
  budgetResourceName?: string | null;
}

export interface AdSetStats {
  adSetId: string;
  name: string;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number | null;
  cpc: number | null;
  conversions: number | null;
}

export interface AdStats {
  spend: number;
  impressions: number;
  clicks: number;
  reach: number | null;
  ctr: number | null;
  cpc: number | null;
  conversions: number | null;
  status: string | null;
  // Meta only: results per ad set, for moving budget between audiences
  adSets?: AdSetStats[];
}

export interface AdRecommendation {
  id: string;
  action: "pause" | "resume" | "set_daily_budget" | "rebalance_ad_sets" | "none";
  dailyBudget: number | null;
  // Budget share per ad set, in the order of remoteIds.adSetIds; 0 pauses that ad set
  adSetShares?: number[] | null;
  reason: string;
  status: "pending" | "applied" | "dismissed" | "rejected";
  createdAt: string;
}
