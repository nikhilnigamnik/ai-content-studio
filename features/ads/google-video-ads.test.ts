import { execFileSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { SECRET_KEYS } from "@/config/settings-fields";
import { fakeFetch, jsonBody } from "@/lib/testing/fake-fetch";
import { createTempDataDir, mockKeychain } from "@/lib/testing/temp-data";

const dataDir = createTempDataDir();
mockKeychain({ [SECRET_KEYS.googleClientSecret]: "google-secret", [SECRET_KEYS.googleRefreshToken]: "google-refresh" });

const { db } = await import("@/lib/db");
const { edits, mediaAssets } = await import("@/lib/db-schema");
const { posts } = await import("@/lib/db-schema-platform");
const { getSettings, saveSettings } = await import("@/features/settings/service");
const { createDemandGenCampaign } = await import("./google-video-ads");

const logoPath = path.join(dataDir, "logo.png");
execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=red:s=300x120", "-frames:v", "1", logoPath]);

saveSettings("integrations", { ...getSettings("integrations"), google: { clientId: "google-client", adsCustomerId: "1234567890", adsLoginCustomerId: "" } });
saveSettings("brandKit", { ...getSettings("brandKit"), logoPath });
saveSettings("brandVoice", { ...getSettings("brandVoice"), businessName: "Skyline Rooftop Lounge Pune" });

db.insert(mediaAssets).values({ id: "asset-1", sourcePath: "/footage/a.mov", fileName: "a.mov", sizeBytes: 1 }).run();
db.insert(edits).values({ id: "edit-1", assetId: "asset-1", presetId: "club-recap", formatId: "reels", quality: "final", status: "done" }).run();

const campaign = {
  id: "campaign-1234567890",
  platform: "youtube" as const,
  name: "Launch",
  brief: "",
  status: "creating" as const,
  currency: "INR",
  totalBudget: 10000,
  dailyBudget: 1000,
  startDate: "2020-01-01",
  endDate: "2099-12-20",
  landingUrl: "https://example.test/launch",
  editId: "edit-1",
  imageId: null,
  plan: {
    campaignName: "Launch",
    objective: "traffic" as const,
    summary: "s",
    dailyBudget: 1000,
    targeting: { countries: ["IN"], cities: ["Pune"], ageMin: 21, ageMax: 40, genders: "all" as const },
    adSets: [{ name: "Nightlife", budgetShare: 1, interests: [], rationale: "r" }],
    copy: {
      primaryTexts: ["Join us Saturday for the launch night on the rooftop"],
      headlines: ["Launch night", "A headline that is far too long for a Demand Gen video ad"],
      descriptions: ["Doors open at 8"],
      callToAction: "BOOK_NOW" as const,
    },
    searchKeywords: [],
    risks: [],
  },
  remoteIds: null,
  stats: null,
  statsUpdatedAt: null,
  recommendations: [],
  alertSentAt: null,
  report: null,
  error: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("createDemandGenCampaign", () => {
  it("asks for a YouTube upload first", async () => {
    await expect(createDemandGenCampaign(campaign)).rejects.toThrow(/Publish this edit to YouTube first/);
  });

  it("refuses a business name longer than Google allows", async () => {
    db.insert(posts).values({ id: "post-1", platform: "youtube", status: "published", editId: "edit-1", remoteId: "dQw4w9WgXcQ", publishedAt: new Date() }).run();
    await expect(createDemandGenCampaign(campaign)).rejects.toThrow(/25 characters/);
    saveSettings("brandVoice", { ...getSettings("brandVoice"), businessName: "Skyline Rooftop" });
  });

  it("builds a paused YouTube-only campaign around the published video", async () => {
    const api = fakeFetch()
      .json("POST", /oauth2\.googleapis\.com\/token/, { access_token: "ya29", expires_in: 3600 })
      .json("POST", /googleAds:search/, { results: [{ customer: { currencyCode: "INR" } }] })
      .json("POST", /geoTargetConstants:suggest/, { geoTargetConstantSuggestions: [{ geoTargetConstant: { resourceName: "geoTargetConstants/1007788" } }] })
      .json("POST", /googleAds:mutate/, {
        mutateOperationResponses: [
          { campaignBudgetResult: { resourceName: "customers/1234567890/campaignBudgets/11" } },
          { campaignResult: { resourceName: "customers/1234567890/campaigns/22" } },
          { adGroupResult: { resourceName: "customers/1234567890/adGroups/33" } },
          { adGroupCriterionResult: { resourceName: "customers/1234567890/adGroupCriteria/33~1" } },
          { assetResult: { resourceName: "customers/1234567890/assets/1" } },
          { assetResult: { resourceName: "customers/1234567890/assets/2" } },
          { adGroupAdResult: { resourceName: "customers/1234567890/adGroupAds/33~44" } },
        ],
      });

    const remote = await createDemandGenCampaign(campaign);

    type Operation = Record<string, { create: Record<string, unknown> }>;
    const { mutateOperations } = jsonBody<{ mutateOperations: Operation[] }>(api.find("POST", /googleAds:mutate/)[0]);
    const created = mutateOperations[1].campaignOperation.create;
    expect(created).toMatchObject({ status: "PAUSED", advertisingChannelType: "DEMAND_GEN", endDateTime: "2099-12-20 23:59:59" });
    expect(created).not.toHaveProperty("startDateTime");
    const group = mutateOperations[2].adGroupOperation.create as { demandGenAdGroupSettings: { channelControls: { selectedChannels: Record<string, boolean> } } };
    expect(group.demandGenAdGroupSettings.channelControls.selectedChannels).toMatchObject({ youtubeShorts: true, gmail: false });
    expect(mutateOperations[3].adGroupCriterionOperation.create).toMatchObject({ location: { geoTargetConstant: "geoTargetConstants/1007788" } });
    expect(mutateOperations[4].assetOperation.create).toMatchObject({ youtubeVideoAsset: { youtubeVideoId: "dQw4w9WgXcQ" } });
    const ad = mutateOperations[6].adGroupAdOperation.create as { ad: { demandGenVideoResponsiveAd: { headlines: { text: string }[]; businessName: { text: string } } } };
    expect(ad.ad.demandGenVideoResponsiveAd.headlines.map((line) => line.text)).toEqual(["Launch night", "Launch"]);
    expect(ad.ad.demandGenVideoResponsiveAd.businessName.text).toBe("Skyline Rooftop");
    expect(remote).toEqual({
      budgetResourceName: "customers/1234567890/campaignBudgets/11",
      campaignId: "customers/1234567890/campaigns/22",
      adSetIds: ["customers/1234567890/adGroups/33"],
      adIds: ["customers/1234567890/adGroupAds/33~44"],
    });
  });
});
