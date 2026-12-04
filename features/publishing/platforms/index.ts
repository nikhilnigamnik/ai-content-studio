import type { PlatformId } from "@/config/platforms";
import type { Post } from "@/lib/db-schema-platform";

import type { Publisher } from "../service";
import type { PostStats } from "../types";
import { fetchInstagramStats, publishToInstagram } from "./instagram";
import { fetchLinkedInStats, publishToLinkedIn } from "./linkedin";
import { fetchThreadsStats, publishToThreads } from "./threads";
import { fetchYouTubeStats, publishToYouTube } from "./youtube";

export const PUBLISHERS: Record<PlatformId, Publisher> = {
  youtube: publishToYouTube,
  instagram: publishToInstagram,
  linkedin: publishToLinkedIn,
  threads: publishToThreads,
};

export const STATS_FETCHERS: Record<PlatformId, (post: Post) => Promise<PostStats>> = {
  youtube: fetchYouTubeStats,
  instagram: fetchInstagramStats,
  linkedin: fetchLinkedInStats,
  threads: fetchThreadsStats,
};
