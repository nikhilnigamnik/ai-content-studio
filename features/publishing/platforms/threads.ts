import { z } from "zod";

import { THREADS_API_BASE } from "@/config/platforms";
import { getThreadsAccessToken, threadsUserId } from "@/features/connections/threads";
import { apiFetch } from "@/features/connections/service";
import type { Post } from "@/lib/db-schema-platform";

import { pollUntil } from "../poll";
import { createPublicMediaUrl } from "../public-media";
import { composeCaption, jpegCopy, type PostMedia, type PublishResult } from "../service";
import type { PostStats } from "../types";
import { insightsSchema, metricValue } from "./insights";

async function threadsCall(label: string, path: string, params: Record<string, string>, method: "GET" | "POST" = "GET") {
  const token = await getThreadsAccessToken();
  const query = new URLSearchParams({ ...params, access_token: token });
  const response = await apiFetch(label, `${THREADS_API_BASE}/${path}?${query}`, { method });
  return response.json() as Promise<unknown>;
}

export async function publishToThreads(post: Post, media: PostMedia): Promise<PublishResult> {
  const userId = threadsUserId();
  const mediaPath = media.kind === "image" ? await jpegCopy(post, media.path) : media.path;
  const mediaUrl = await createPublicMediaUrl(mediaPath);

  const container = z.object({ id: z.string() }).parse(
    await threadsCall(
      "Threads post start",
      `${userId}/threads`,
      {
        media_type: media.kind === "video" ? "VIDEO" : "IMAGE",
        [media.kind === "video" ? "video_url" : "image_url"]: mediaUrl,
        text: composeCaption(post),
      },
      "POST",
    ),
  );

  await pollUntil("Threads media", async () => {
    const status = z
      .object({ status: z.string(), error_message: z.string().optional() })
      .parse(await threadsCall("Threads media status", container.id, { fields: "status,error_message" }));
    if (status.status === "ERROR" || status.status === "EXPIRED") {
      throw new Error(`Threads could not process the media: ${status.error_message ?? status.status}`);
    }
    return status.status === "FINISHED" ? true : null;
  });

  const published = z
    .object({ id: z.string() })
    .parse(await threadsCall("Threads publish", `${userId}/threads_publish`, { creation_id: container.id }, "POST"));
  const link = z
    .object({ permalink: z.string().optional() })
    .parse(await threadsCall("Threads permalink", published.id, { fields: "permalink" }));
  return { remoteId: published.id, remoteUrl: link.permalink ?? null };
}

export async function fetchThreadsStats(post: Post): Promise<PostStats> {
  const { data } = insightsSchema.parse(
    await threadsCall("Threads stats", `${post.remoteId}/insights`, { metric: "views,likes,replies,reposts,quotes,shares" }),
  );
  const reposts = (metricValue(data, "reposts") ?? 0) + (metricValue(data, "quotes") ?? 0) + (metricValue(data, "shares") ?? 0);
  return {
    views: metricValue(data, "views"),
    likes: metricValue(data, "likes"),
    comments: metricValue(data, "replies"),
    shares: reposts,
    saves: null,
    reach: null,
  };
}
