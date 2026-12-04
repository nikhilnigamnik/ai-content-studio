import { AD_PLATFORM_PROMPTS } from "@/config/ads";
import { CLAUDE_TASKS } from "@/config/ai";
import { getEdit } from "@/features/edit-plan/service";
import { claudePreview, getImage } from "@/features/images/service";
import { getAsset } from "@/features/media/service";
import { brandVoicePrompt, getSettings } from "@/features/settings/service";
import { listThumbnails } from "@/features/thumbnails/service";
import { imageBlock, requestStructured, textBlock, type ContentBlock } from "@/lib/claude";

import { pickCreative } from "./creative-picker";
import { campaignDays, capDailyBudget, normaliseShares } from "./limits";
import { adPlanSchema, type AdPlan } from "./schema";
import { getCampaign, updateCampaign } from "./service";

const PLAN_SYSTEM_PROMPT = `You are a performance marketer planning a small business's paid campaign.
Build one campaign from the brief: objective, a realistic daily budget, location and demographic targeting, one to three audiences to test with a budget split, and ad copy.
Rules:
- Stay within the budget and dates given. Never promise results.
- Ad copy follows the brand voice, is specific, and makes no claims that are not in the brief (no fake discounts, prices or testimonials).
- Interests must be real, broad interest categories that ad platforms offer.
- Flag anything that could break ad policies (alcohol, age-restricted events, health or financial claims) in risks.`;

async function creativeBlocks(editId: string | null, imageId: string | null): Promise<ContentBlock[]> {
  if (imageId) {
    const image = getImage(imageId);
    return [textBlock([`Creative: image "${image.title}"`, image.insights?.summary].filter(Boolean).join("\n")), await imageBlock(await claudePreview(image))];
  }
  if (!editId) return [textBlock("No creative chosen yet; write copy that works with a short event video.")];
  const edit = getEdit(editId);
  const asset = getAsset(edit.assetId);
  const blocks: ContentBlock[] = [
    textBlock(
      [`Creative: video "${edit.plan?.title ?? asset.fileName}"`, edit.plan?.summary, asset.insights?.summary].filter(Boolean).join("\n"),
    ),
  ];
  const thumbnail = listThumbnails(editId)[0];
  if (thumbnail) blocks.push(await imageBlock(thumbnail.path));
  else if (asset.analysis?.keyframes[0]) blocks.push(await imageBlock(asset.analysis.keyframes[0].path));
  return blocks;
}

function hasCreative(campaignId: string): boolean {
  const campaign = getCampaign(campaignId);
  return campaign.editId !== null || campaign.imageId !== null;
}

export async function handleAdPlan(campaignId: string): Promise<void> {
  if (!hasCreative(campaignId)) await pickCreative(campaignId);
  const campaign = getCampaign(campaignId);
  const limits = getSettings("adLimits");
  const days = campaignDays(campaign.startDate, campaign.endDate);

  const plan = await requestStructured({
    task: CLAUDE_TASKS.adPlan,
    label: "ad plan",
    system: PLAN_SYSTEM_PROMPT,
    content: [
      textBlock(
        [
          `Platform: ${AD_PLATFORM_PROMPTS[campaign.platform]}`,
          campaign.brief,
          `Total budget: ${campaign.totalBudget} ${campaign.currency} over ${days} days (${campaign.startDate} to ${campaign.endDate})`,
          `Hard limit: at most ${limits.maxDailyBudget} ${campaign.currency} per day`,
          `Landing page: ${campaign.landingUrl}`,
          "",
          "Brand voice:",
          brandVoicePrompt(),
        ].join("\n"),
      ),
      ...(await creativeBlocks(campaign.editId, campaign.imageId)),
    ],
    schema: adPlanSchema,
  });

  const adSets = plan.adSets.slice(0, 3);
  const shares = normaliseShares(adSets.map((adSet) => adSet.budgetShare));
  const checked: AdPlan = {
    ...plan,
    dailyBudget: capDailyBudget(plan.dailyBudget, campaign.totalBudget, days, limits),
    targeting: {
      ...plan.targeting,
      ageMin: Math.max(18, Math.min(65, Math.round(plan.targeting.ageMin))),
      ageMax: Math.max(18, Math.min(65, Math.round(plan.targeting.ageMax))),
    },
    adSets: adSets.map((adSet, index) => ({ ...adSet, budgetShare: shares[index] })),
  };
  updateCampaign(campaignId, { plan: checked, name: checked.campaignName, dailyBudget: checked.dailyBudget, status: "draft", error: null });
}
