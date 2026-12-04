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
}

export interface FailJobResult {
  willRetry: boolean;
}
