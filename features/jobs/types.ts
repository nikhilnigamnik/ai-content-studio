import type { ImageOperation } from "@/features/images/schema";
import type { JOB_TYPES } from "@/config/jobs";

export type JobType = (typeof JOB_TYPES)[number];

export interface JobPayloads {
  ingest: { assetId: string };
  proxy: { assetId: string };
  analyze: { assetId: string };
  insights: { assetId: string };
  beats: { trackId: string };
  plan: { editId: string };
  render: { editId: string };
  publish: { postId: string };
  thumbnails: { editId: string; thumbnailId?: string; shouldEnhance?: boolean };
  packStep: { editId: string };
  imageEdit: { imageId: string; operation: ImageOperation };
  imageInsights: { imageId: string };
  adPlan: { campaignId: string };
  adCreate: { campaignId: string };
  adSync: { campaignId?: string };
  waSync: Record<string, never>;
  waSend: { campaignId: string };
  statsRefresh: Record<string, never>;
  performanceReport: Record<string, never>;
  maintenance: Record<string, never>;
}

export interface FailJobResult {
  willRetry: boolean;
}
