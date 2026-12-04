import type { ExportFormatId } from "./export-formats";
import type { PlatformId } from "./platforms";

export const EVENT_NAME_MAX_LENGTH = 120;
// More clips than this make the edit plan too big to judge well in one Claude call
export const EVENT_MAX_CLIPS = 40;

// Keyframe images sent with an event edit plan, shared across its clips
export const EVENT_MAX_KEYFRAMES = 60;
// Transcript text sent with an event edit plan, shared across its clips
export const EVENT_TRANSCRIPT_CHAR_BUDGET = 40_000;
export const EVENT_MIN_TRANSCRIPT_CHARS_PER_CLIP = 600;

// Where each pack format is posted, and in which order over the week
export const PACK_FORMATS: { formatId: ExportFormatId; platform: PlatformId }[] = [
  { formatId: "reels", platform: "instagram" },
  { formatId: "shorts", platform: "youtube" },
  { formatId: "linkedin", platform: "linkedin" },
  { formatId: "youtube", platform: "youtube" },
];

// Proposed posting times: one post a day at this local time, starting on the pack's start date
export const PACK_POST_HOUR = 18;
export const PACK_POST_MINUTE = 30;
export const PACK_DAYS_BETWEEN_POSTS = 1;
