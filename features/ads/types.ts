export interface AdRemoteIds {
  campaignId: string | null;
  adSetIds: string[];
  adIds: string[];
  budgetResourceName?: string | null;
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
}

export interface AdRecommendation {
  id: string;
  action: "pause" | "resume" | "set_daily_budget" | "none";
  dailyBudget: number | null;
  reason: string;
  status: "pending" | "applied" | "dismissed" | "rejected";
  createdAt: string;
}
