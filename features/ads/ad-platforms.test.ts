import { beforeEach, describe, expect, it } from "vitest";

import { SECRET_KEYS } from "@/config/settings-fields";
import { fakeFetch, formBody, jsonBody } from "@/lib/testing/fake-fetch";
import { mockKeychain, createTempDataDir, writeFakeFile } from "@/lib/testing/temp-data";

const dataDir = createTempDataDir();
mockKeychain({
  [SECRET_KEYS.googleClientSecret]: "google-secret",
  [SECRET_KEYS.googleRefreshToken]: "google-refresh",
  [SECRET_KEYS.metaSystemUserToken]: "meta-token",
});

const { db } = await import("@/lib/db");
const { images } = await import("@/lib/db-schema-platform");
const { getSettings, saveSettings } = await import("@/features/settings/service");
const { clearGoogleTokenCache } = await import("@/features/connections/google");
const { createMetaCampaign } = await import("./meta-ads");
const { createGoogleCampaign } = await import("./google-ads");

const integrations = getSettings("integrations");
saveSettings("integrations", {
  ...integrations,
  google: { clientId: "google-client", adsCustomerId: "123-456-7890", adsLoginCustomerId: "" },
  meta: { pageId: "page-1", instagramUserId: "ig-1", adAccountId: "998877", wabaId: "" },
});

const imagePath = writeFakeFile(dataDir, "images/ad.png", 400);
db.insert(images)
  .values({ id: "img-1", title: "Ad", versions: [{ id: "v1", path: imagePath, operation: "import", prompt: null, createdAt: new Date().toISOString() }] })
  .run();

const plan = {
  campaignName: "Launch",
  objective: "traffic" as const,
  summary: "s",
  dailyBudget: 1000,
  targeting: { countries: ["IN"], cities: ["Pune"], ageMin: 21, ageMax: 40, genders: "all" as const },
  adSets: [
    { name: "Nightlife", budgetShare: 0.6, interests: ["Nightlife"], rationale: "r" },
    { name: "Music", budgetShare: 0.4, interests: ["Live music"], rationale: "r" },
  ],
  copy: {
    primaryTexts: ["Join us Saturday for the launch night"],
    headlines: ["Launch night", "Saturday in Pune", "Book a table"],
    descriptions: ["Doors open at 8", "Limited tables"],
    callToAction: "BOOK_NOW" as const,
  },
  searchKeywords: ["pune nightlife", "club pune"],
  risks: [],
};

const campaign = {
  id: "campaign-1234567890",
  platform: "meta" as const,
  name: "Launch",
  brief: "{}",
  status: "creating" as const,
  currency: "INR",
  totalBudget: 10000,
  dailyBudget: 1000,
  startDate: "2026-12-10",
  endDate: "2026-12-20",
  landingUrl: "https://example.test/launch",
  editId: null,
  imageId: "img-1",
  plan,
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

beforeEach(() => clearGoogleTokenCache());

function metaApi(currency = "INR") {
  let next = 0;
  return fakeFetch()
    .json("GET", /act_998877\?/, { currency, account_status: 1 })
    .json("GET", /search\?.*adgeolocation/, { data: [{ key: "1035921", name: "Pune" }] })
    .json("GET", /search\?.*adinterest/, { data: [{ id: "6003", name: "Nightlife" }] })
    .json("POST", /act_998877\/adimages/, { images: { "ad.png": { hash: "hash-1" } } })
    .on("POST", /act_998877\/(campaigns|adcreatives|adsets|ads)$/, () => Response.json({ id: `id-${++next}` }));
}

describe("createMetaCampaign", () => {
  it("creates every level paused, with minor-unit budgets split by share", async () => {
    const api = metaApi();
    const remote = await createMetaCampaign(campaign);

    const created = formBody(api.find("POST", /campaigns$/)[0]);
    expect(created).toMatchObject({ status: "PAUSED", objective: "OUTCOME_TRAFFIC", special_ad_categories: "[]", is_adset_budget_sharing_enabled: "false" });

    const adSets = api.find("POST", /adsets$/).map(formBody);
    expect(adSets.map((set) => set.daily_budget)).toEqual(["60000", "40000"]);
    expect(adSets.every((set) => set.status === "PAUSED")).toBe(true);
    const targeting = JSON.parse(adSets[0].targeting);
    expect(targeting.targeting_automation).toEqual({ advantage_audience: 0 });
    expect(targeting.geo_locations.cities[0]).toMatchObject({ key: "1035921", distance_unit: "kilometer" });
    expect(targeting.flexible_spec[0].interests[0]).toEqual({ id: "6003", name: "Nightlife" });

    const creative = JSON.parse(formBody(api.find("POST", /adcreatives$/)[0]).object_story_spec);
    expect(creative.link_data).toMatchObject({ image_hash: "hash-1", link: "https://example.test/launch" });
    expect(creative.instagram_user_id).toBe("ig-1");

    expect(api.find("POST", /ads$/).map((request) => formBody(request).status)).toEqual(["PAUSED", "PAUSED"]);
    expect(remote.campaignId).toBe("id-1");
    expect(remote.adSetIds).toHaveLength(2);
    expect(remote.adIds).toHaveLength(2);
  });

  it("refuses before creating anything when the account currency differs", async () => {
    const api = metaApi("USD");
    await expect(createMetaCampaign(campaign)).rejects.toThrow(/bills in USD/);
    expect(api.find("POST", /./)).toHaveLength(0);
  });
});

describe("createGoogleCampaign", () => {
  function googleApi(currency = "INR") {
    return fakeFetch()
      .json("POST", /oauth2\.googleapis\.com\/token/, { access_token: "ya29", expires_in: 3600 })
      .json("POST", /googleAds:search/, { results: [{ customer: { currencyCode: currency } }] })
      .json("POST", /geoTargetConstants:suggest/, { geoTargetConstantSuggestions: [{ geoTargetConstant: { resourceName: "geoTargetConstants/1007788" } }] })
      .json("POST", /googleAds:mutate/, {
        mutateOperationResponses: [
          { campaignBudgetResult: { resourceName: "customers/1234567890/campaignBudgets/11" } },
          { campaignResult: { resourceName: "customers/1234567890/campaigns/22" } },
          { campaignCriterionResult: { resourceName: "customers/1234567890/campaignCriteria/22~1" } },
          { adGroupResult: { resourceName: "customers/1234567890/adGroups/33" } },
          { adGroupAdResult: { resourceName: "customers/1234567890/adGroupAds/33~44" } },
        ],
      });
  }

  it("sends one atomic mutate with a paused campaign and the budget in micros", async () => {
    const api = googleApi();
    const remote = await createGoogleCampaign({ ...campaign, platform: "google" });

    const mutate = api.find("POST", /googleAds:mutate/)[0];
    expect(mutate.url).toContain("customers/1234567890/");
    expect(mutate.headers.authorization).toBe("Bearer ya29");
    const { mutateOperations } = jsonBody<{ mutateOperations: Record<string, { create: Record<string, unknown> }>[] }>(mutate);
    expect(mutateOperations[0].campaignBudgetOperation.create.amountMicros).toBe("1000000000");
    expect(mutateOperations[1].campaignOperation.create).toMatchObject({ status: "PAUSED", advertisingChannelType: "SEARCH" });
    const keywords = mutateOperations.filter((operation) => operation.adGroupCriterionOperation);
    expect(keywords).toHaveLength(2);
    expect(remote).toEqual({
      budgetResourceName: "customers/1234567890/campaignBudgets/11",
      campaignId: "customers/1234567890/campaigns/22",
      adSetIds: ["customers/1234567890/adGroups/33"],
      adIds: ["customers/1234567890/adGroupAds/33~44"],
    });
  });

  it("refuses when the account bills in another currency", async () => {
    const api = googleApi("EUR");
    await expect(createGoogleCampaign({ ...campaign, platform: "google" })).rejects.toThrow(/bills in EUR/);
    expect(api.find("POST", /googleAds:mutate/)).toHaveLength(0);
  });
});
