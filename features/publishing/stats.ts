import { subDays } from "date-fns";
import { z } from "zod";

import { CLAUDE_TASKS } from "@/config/ai";
import { STATS_REFRESH_WINDOW_DAYS } from "@/config/platforms";
import { PermanentJobError } from "@/features/jobs/errors";
import { brandVoicePrompt, getSettings, saveSettings } from "@/features/settings/service";
import { requestStructured, textBlock } from "@/lib/claude";
import { createLogger } from "@/lib/logger";

import { STATS_FETCHERS } from "./platforms";
import { listPosts, updatePost } from "./service";

const log = createLogger("stats");

export async function handleStatsRefresh(): Promise<void> {
  const cutoff = subDays(new Date(), STATS_REFRESH_WINDOW_DAYS);
  const recent = listPosts(["published"]).filter((post) => post.remoteId && post.publishedAt && post.publishedAt > cutoff);
  for (const post of recent) {
    try {
      const stats = await STATS_FETCHERS[post.platform](post);
      updatePost(post.id, { stats, statsUpdatedAt: new Date() });
    } catch (error) {
      // One platform failing (or lacking analytics permission) should not stop the others
      log.warn(`Stats for ${post.platform} post ${post.id} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

const reportSchema = z.object({
  headline: z.string().describe("One-sentence verdict"),
  whatWorked: z.array(z.string()),
  whatDidNot: z.array(z.string()),
  nextSteps: z.array(z.string()).describe("Three to five concrete things to post or change next"),
  bestTimes: z.string().describe("What the data says about posting times, or that there is not enough data"),
});

export type PerformanceReport = z.infer<typeof reportSchema> & { createdAt: string };

export async function handlePerformanceReport(): Promise<void> {
  const published = listPosts(["published"]).filter((post) => post.stats);
  if (published.length === 0) throw new PermanentJobError("No published posts with stats yet. Refresh stats after posting.");
  const rows = published.slice(0, 60).map((post) =>
    JSON.stringify({
      platform: post.platform,
      publishedAt: post.publishedAt?.toISOString(),
      title: post.title,
      caption: post.body.slice(0, 300),
      hashtags: post.hashtags,
      stats: post.stats,
    }),
  );
  const report = await requestStructured({
    task: CLAUDE_TASKS.performance,
    label: "performance report",
    system:
      "You are a social media analyst for a small business. Compare posts within each platform (not across platforms). Base every claim on the numbers given; say when the sample is too small.",
    content: [textBlock(`Brand:\n${brandVoicePrompt()}\n\nPublished posts (newest first):\n${rows.join("\n")}`)],
    schema: reportSchema,
  });
  saveSettings("performanceReport", { ...report, createdAt: new Date().toISOString() });
}

export function getPerformanceReport(): PerformanceReport | null {
  const report = getSettings("performanceReport");
  return report.createdAt ? report : null;
}
