import { z } from "zod";

import { AD_PLATFORMS } from "@/config/ads";

export const AD_OBJECTIVES = ["awareness", "traffic", "engagement", "leads"] as const;
export const AD_CALLS_TO_ACTION = ["LEARN_MORE", "BOOK_NOW", "SHOP_NOW", "SIGN_UP", "CONTACT_US", "GET_OFFER"] as const;

export const adPlanSchema = z.object({
  campaignName: z.string().describe("Short internal campaign name"),
  objective: z.enum(AD_OBJECTIVES),
  summary: z.string().describe("Two sentences: who this reaches and why it should work"),
  dailyBudget: z.number().describe("Daily budget in the account currency, whole units"),
  targeting: z.object({
    countries: z.array(z.string()).describe("ISO 3166 two-letter country codes"),
    cities: z.array(z.string()).describe("City names, empty for whole countries"),
    ageMin: z.number(),
    ageMax: z.number(),
    genders: z.enum(["all", "male", "female"]),
  }),
  adSets: z
    .array(
      z.object({
        name: z.string(),
        budgetShare: z.number().describe("Fraction of the daily budget, all ad sets add up to 1"),
        interests: z.array(z.string()).describe("Plain interest names such as Nightlife or Live music"),
        rationale: z.string(),
      }),
    )
    .describe("One to three audiences to test"),
  copy: z.object({
    primaryTexts: z.array(z.string()).describe("One to three main ad texts, under 125 characters each"),
    headlines: z.array(z.string()).describe("Three to five headlines, under 30 characters each"),
    descriptions: z.array(z.string()).describe("Two to four descriptions, under 90 characters each"),
    callToAction: z.enum(AD_CALLS_TO_ACTION),
  }),
  searchKeywords: z.array(z.string()).describe("Five to fifteen search keywords, for Google Search campaigns"),
  risks: z.array(z.string()).describe("Policy or budget risks to check before launch"),
});

export type AdPlan = z.infer<typeof adPlanSchema>;

export const adOptimisationSchema = z.object({
  summary: z.string().describe("Plain-language report on how the campaign is doing"),
  action: z.enum(["pause", "resume", "set_daily_budget", "rebalance_ad_sets", "none"]),
  dailyBudget: z.number().nullable().describe("New daily budget for set_daily_budget, else null"),
  adSetShares: z
    .array(z.number())
    .nullable()
    .describe("For rebalance_ad_sets: new budget share per ad set, in the order given, 0 pauses it; else null"),
  reason: z.string(),
});

export type AdOptimisation = z.infer<typeof adOptimisationSchema>;

export const adBriefSchema = z
  .object({
    platform: z.enum(AD_PLATFORMS),
    goal: z.string().trim().min(10, "Describe the goal in a sentence"),
    totalBudget: z.coerce.number().positive("Enter a budget"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    landingUrl: z.url("Enter the page people should visit"),
    location: z.string().trim().min(2, "Where should the ads run?"),
    audience: z.string().trim().default(""),
  })
  .refine((brief) => brief.endDate > brief.startDate, { message: "End date must be after the start date", path: ["endDate"] });

export type AdBrief = z.infer<typeof adBriefSchema>;
