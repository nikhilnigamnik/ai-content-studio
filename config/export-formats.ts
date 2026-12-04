export interface ExportFormat {
  id: ExportFormatId;
  label: string;
  width: number;
  height: number;
  fps: number;
  videoBitrate: string;
  maxDurationSec: number;
}

export type ExportFormatId = "reels" | "shorts" | "youtube" | "linkedin";

export const EXPORT_FORMATS: Record<ExportFormatId, ExportFormat> = {
  reels: {
    id: "reels",
    label: "Instagram Reels (9:16)",
    width: 1080,
    height: 1920,
    fps: 30,
    videoBitrate: "12M",
    maxDurationSec: 90,
  },
  shorts: {
    id: "shorts",
    label: "YouTube Shorts (9:16)",
    width: 1080,
    height: 1920,
    fps: 30,
    videoBitrate: "12M",
    maxDurationSec: 60,
  },
  youtube: {
    id: "youtube",
    label: "YouTube (16:9)",
    width: 1920,
    height: 1080,
    fps: 30,
    videoBitrate: "16M",
    maxDurationSec: 600,
  },
  linkedin: {
    id: "linkedin",
    label: "LinkedIn (4:5)",
    width: 1080,
    height: 1350,
    fps: 30,
    videoBitrate: "10M",
    maxDurationSec: 180,
  },
};

export const EXPORT_FORMAT_IDS = Object.keys(EXPORT_FORMATS) as ExportFormatId[];
