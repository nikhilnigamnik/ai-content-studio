import { CLAUDE_TASKS } from "@/config/ai";
import type { AssetAnalysis } from "@/features/analysis/types";
import { getAsset, updateAsset } from "@/features/media/service";
import { brandVoicePrompt } from "@/features/settings/service";
import { imageBlock, requestStructured, textBlock, type ContentBlock } from "@/lib/claude";

import { identifyMusic } from "./music-id";
import { contentInsightSchema, type ContentInsight } from "./schema";

const INSIGHT_SYSTEM_PROMPT = `You are the content lead for a business that turns event and promo footage into social media posts.
Look at the keyframes and transcript and describe what the footage offers. Be concrete: name what is visible and said.
Timestamps must come from the keyframe times or transcript given. Only flag warnings you can actually see or hear.`;

function transcriptText(analysis: AssetAnalysis): string {
  if (analysis.transcript.segments.length === 0) return "No speech detected.";
  return analysis.transcript.segments.map((segment) => `[${segment.start.toFixed(1)}s] ${segment.text.trim()}`).join("\n");
}

export async function analyseFootage(analysis: AssetAnalysis, fileName: string, durationSec: number): Promise<ContentInsight> {
  const content: ContentBlock[] = [
    textBlock(
      [`File: ${fileName}`, `Duration: ${durationSec.toFixed(1)}s`, "", "Brand:", brandVoicePrompt(), "", "Transcript:", transcriptText(analysis)].join("\n"),
    ),
  ];
  for (const keyframe of analysis.keyframes) {
    content.push(textBlock(`Keyframe at ${keyframe.time.toFixed(1)}s`), await imageBlock(keyframe.path));
  }
  return requestStructured({
    task: CLAUDE_TASKS.contentAnalysis,
    label: "content analysis",
    system: INSIGHT_SYSTEM_PROMPT,
    content,
    schema: contentInsightSchema,
  });
}

export async function analyseImage(imagePath: string, note: string): Promise<ContentInsight> {
  return requestStructured({
    task: CLAUDE_TASKS.contentAnalysis,
    label: "image analysis",
    system: INSIGHT_SYSTEM_PROMPT,
    content: [
      textBlock(`${note}\n\nBrand:\n${brandVoicePrompt()}\n\nThis is a still image, not footage: leave key moments empty.`),
      await imageBlock(imagePath),
    ],
    schema: contentInsightSchema,
  });
}

export async function handleInsights(assetId: string): Promise<void> {
  const asset = getAsset(assetId);
  if (!asset.analysis || asset.durationSec === null) throw new Error(`${asset.fileName} has not been analysed yet`);
  updateAsset(assetId, { insightsError: null });

  const musicId = asset.audioPath ? await identifyMusic(asset.audioPath) : null;
  const insights = await analyseFootage(asset.analysis, asset.fileName, asset.durationSec);
  updateAsset(assetId, { insights, musicId });
}
