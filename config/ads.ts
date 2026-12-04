export const AD_PLATFORMS = ["meta", "google", "youtube"] as const;

// Creative select value meaning Claude picks from final edits and images when it plans
export const AUTO_CREATIVE_VALUE = "auto";
export type AdPlatform = (typeof AD_PLATFORMS)[number];

export const AD_PLATFORM_LABELS: Record<AdPlatform, string> = {
  meta: "Facebook and Instagram",
  google: "Google Search",
  youtube: "YouTube video (Google Ads)",
};

export const AD_PLATFORM_SHORT_LABELS: Record<AdPlatform, string> = {
  meta: "Meta",
  google: "Google Search",
  youtube: "YouTube",
};

export const AD_PLATFORM_PROMPTS: Record<AdPlatform, string> = {
  meta: "Meta (Facebook and Instagram)",
  google: "Google Search ads. Write search keywords people would type.",
  youtube: "YouTube video ads (Google Demand Gen) on In-feed, In-stream and Shorts. Headlines up to 40 characters, descriptions up to 90.",
};

// Demand Gen video ad limits (Google Ads help, checked 2026-12-04)
export const DEMAND_GEN_TEXT = {
  headline: { max: 40, count: 5 },
  longHeadline: { max: 90, count: 5 },
  description: { max: 90, count: 5 },
  businessName: { max: 25 },
} as const;
export const DEMAND_GEN_LOGO_SIZE = 512;
export const DEMAND_GEN_LOGO_MAX_BYTES = 150 * 1024;
