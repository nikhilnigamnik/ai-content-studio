import { z } from "zod";

import { AD_PLATFORM_PROMPTS } from "@/config/ads";
import { CLAUDE_TASKS } from "@/config/ai";
import { recordAudit } from "@/features/audit/service";
import { listEdits } from "@/features/edit-plan/service";
import { claudePreview, listImages } from "@/features/images/service";
import { getAsset } from "@/features/media/service";
import { listThumbnails } from "@/features/thumbnails/service";
import { imageBlock, requestStructured, textBlock, type ContentBlock } from "@/lib/claude";
import type { AdCampaign } from "@/lib/db-schema-platform";

import { youtubeVideoIdForEdit } from "./google-video-ads";
import { getCampaign, updateCampaign } from "./service";

const MAX_CANDIDATES = 8;

interface Candidate {
  key: string;
  editId: string | null;
  imageId: string | null;
  description: string;
  previewPath: string | null;
}

const pickSchema = z.object({
  creativeKey: z.string().describe("The key of the chosen creative, exactly as listed"),
  reason: z.string().describe("One sentence on why it fits the goal and platform"),
});

async function listCandidates(campaign: AdCampaign): Promise<Candidate[]> {
  const videos: Candidate[] = listEdits()
    .filter((edit) => edit.quality === "final" && edit.outputPath && edit.plan)
    .filter((edit) => campaign.platform !== "youtube" || youtubeVideoIdForEdit(edit.id) !== null)
    .map((edit) => {
      const asset = getAsset(edit.assetId);
      return {
        key: `edit:${edit.id}`,
        editId: edit.id,
        imageId: null,
        description: [`Video "${edit.plan?.title}" (${Math.round(edit.plan?.durationSec ?? 0)} s, ${edit.formatId})`, edit.plan?.summary, asset.insights?.summary]
          .filter(Boolean)
          .join(". "),
        previewPath: listThumbnails(edit.id)[0]?.path ?? asset.analysis?.keyframes[0]?.path ?? null,
      };
    });
  // YouTube ads play a YouTube video, so images are not an option there
  const images: Candidate[] =
    campaign.platform === "youtube"
      ? []
      : await Promise.all(
          listImages().map(async (image) => ({
            key: `image:${image.id}`,
            editId: null,
            imageId: image.id,
            description: [`Image "${image.title}"`, image.insights?.summary].filter(Boolean).join(". "),
            previewPath: await claudePreview(image),
          })),
        );
  return [...videos, ...images].slice(0, MAX_CANDIDATES);
}

// Picks the creative for a campaign briefed with "Let Claude choose"; returns false when there is nothing to pick
export async function pickCreative(campaignId: string): Promise<boolean> {
  const campaign = getCampaign(campaignId);
  const candidates = await listCandidates(campaign);
  if (candidates.length === 0) {
    if (campaign.platform === "youtube") throw new Error("YouTube ads need a final edit that is published to YouTube. Publish one first.");
    return false;
  }

  let chosen = candidates[0];
  let reason = "Only one creative available";
  if (candidates.length > 1) {
    const content: ContentBlock[] = [
      textBlock([`Platform: ${AD_PLATFORM_PROMPTS[campaign.platform]}`, campaign.brief, "", "Creatives to choose from:"].join("\n")),
    ];
    for (const candidate of candidates) {
      content.push(textBlock(`Key ${candidate.key}: ${candidate.description}`));
      if (candidate.previewPath) content.push(await imageBlock(candidate.previewPath));
    }
    const pick = await requestStructured({
      task: CLAUDE_TASKS.adCreative,
      label: "creative choice",
      system:
        "You pick the one creative most likely to work for this paid campaign: it must match the goal, suit the platform's placements and look like the business at its best. Answer with one of the listed keys.",
      content,
      schema: pickSchema,
    });
    chosen = candidates.find((candidate) => candidate.key === pick.creativeKey) ?? chosen;
    reason = pick.reason;
  }

  updateCampaign(campaignId, { editId: chosen.editId, imageId: chosen.imageId });
  recordAudit("ai", "ad.creative_chosen", campaignId, { creative: chosen.key, reason });
  return true;
}
