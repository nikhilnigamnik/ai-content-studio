export const PLATFORM_IDS = ["youtube", "instagram", "linkedin", "threads"] as const;
export type PlatformId = (typeof PLATFORM_IDS)[number];

export interface PlatformRules {
  label: string;
  maxVideoSec: number;
  captionLimit: number;
  titleLimit: number | null;
  maxHashtags: number;
  supportsImages: boolean;
  // Threads fetches media from a public URL; the others take uploaded bytes
  needsPublicMediaUrl: boolean;
}

export const PLATFORM_RULES: Record<PlatformId, PlatformRules> = {
  youtube: { label: "YouTube", maxVideoSec: 15 * 60, captionLimit: 5000, titleLimit: 100, maxHashtags: 15, supportsImages: false, needsPublicMediaUrl: false },
  instagram: { label: "Instagram", maxVideoSec: 15 * 60, captionLimit: 2200, titleLimit: null, maxHashtags: 30, supportsImages: true, needsPublicMediaUrl: false },
  linkedin: { label: "LinkedIn", maxVideoSec: 30 * 60, captionLimit: 3000, titleLimit: 200, maxHashtags: 5, supportsImages: true, needsPublicMediaUrl: false },
  threads: { label: "Threads", maxVideoSec: 5 * 60, captionLimit: 500, titleLimit: null, maxHashtags: 1, supportsImages: true, needsPublicMediaUrl: true },
};

export const YOUTUBE_CATEGORY_ID = "22";
export const LINKEDIN_API_VERSION = "202611";
export const THREADS_API_BASE = "https://graph.threads.com/v1.0";
export const YOUTUBE_UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos";
export const YOUTUBE_THUMBNAIL_URL = "https://www.googleapis.com/upload/youtube/v3/thumbnails/set";
export const YOUTUBE_API_BASE = "https://youtube.googleapis.com/youtube/v3";
export const LINKEDIN_API_BASE = "https://api.linkedin.com";

// Media containers on Threads and Instagram take a while to process after upload
export const MEDIA_POLL_INTERVAL_MS = 10_000;
export const MEDIA_POLL_TIMEOUT_MS = 10 * 60_000;
// Stats for posts older than this are no longer refreshed automatically
export const STATS_REFRESH_WINDOW_DAYS = 30;

export const THREADS_REFRESH_URL = "https://graph.threads.com/refresh_access_token";

// Pin one Graph API version; versions stay available for about two years
export const META_GRAPH_VERSION = "v27.0";
export const META_GRAPH_BASE = `https://graph.facebook.com/${META_GRAPH_VERSION}`;
export const META_RUPLOAD_BASE = "https://rupload.facebook.com";
// Instagram polling guidance: about once a minute for up to five minutes, but Reels from long videos take longer
export const INSTAGRAM_POLL_INTERVAL_MS = 30_000;
export const INSTAGRAM_FALLBACK_DAILY_LIMIT = 50;
