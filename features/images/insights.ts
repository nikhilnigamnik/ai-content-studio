import { enqueueJob } from "@/features/jobs/service";
import { analyseImage } from "@/features/insights/service";

import { claudePreview, getImage, updateImage } from "./service";

// On demand rather than on import: a folder import would otherwise make one paid Claude call per image
export function requestImageInsights(imageId: string): void {
  const image = getImage(imageId);
  if (image.isAnalysing) return;
  updateImage(imageId, { isAnalysing: true, insightsError: null });
  enqueueJob("imageInsights", { imageId: image.id });
}

export async function handleImageInsights(imageId: string): Promise<void> {
  const image = getImage(imageId);
  const insights = await analyseImage(await claudePreview(image), `Image titled "${image.title}"`);
  updateImage(imageId, { insights, isAnalysing: false, insightsError: null });
}

export function markImageInsightsFailed(imageId: string, error: string): void {
  updateImage(imageId, { isAnalysing: false, insightsError: error });
}
