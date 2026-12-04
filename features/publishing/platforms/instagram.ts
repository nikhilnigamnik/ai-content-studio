import fs from "node:fs";

import { z } from "zod";

import {
  INSTAGRAM_FALLBACK_DAILY_LIMIT,
  INSTAGRAM_POLL_INTERVAL_MS,
  META_GRAPH_VERSION,
  META_RUPLOAD_BASE,
} from "@/config/platforms";
import { getMetaToken, idSchema, metaGet, metaPost, requireMetaId } from "@/features/connections/meta";
import { apiFetch } from "@/features/connections/service";
import type { Post } from "@/lib/db-schema-platform";

import { pollUntil } from "../poll";
import { createPublicMediaUrl } from "../public-media";
import { composeCaption, jpegCopy, type PostMedia, type PublishResult } from "../service";
import type { PostStats } from "../types";
import { insightsSchema, metricValue } from "./insights";

const limitSchema = z.object({
  data: z
    .array(z.object({ quota_usage: z.number().optional(), config: z.object({ quota_total: z.number().optional() }).optional() }))
    .default([]),
});

async function assertPublishingQuota(igUserId: string): Promise<void> {
  const { data } = await metaGet("Instagram quota check", `${igUserId}/content_publishing_limit`, { fields: "config,quota_usage" }, limitSchema);
  const usage = data[0]?.quota_usage ?? 0;
  const total = data[0]?.config?.quota_total ?? INSTAGRAM_FALLBACK_DAILY_LIMIT;
  if (usage >= total) throw new Error(`Instagram's limit of ${total} posts in 24 hours is used up. Schedule this for later.`);
}

async function uploadReel(post: Post, media: PostMedia, igUserId: string): Promise<string> {
  const container = await metaPost(
    "Instagram Reel start",
    `${igUserId}/media`,
    {
      media_type: "REELS",
      upload_type: "resumable",
      caption: composeCaption(post),
      share_to_feed: true,
      thumb_offset: media.thumbnailSec !== null ? Math.round(media.thumbnailSec * 1000) : undefined,
    },
    idSchema,
  );
  const file = await fs.openAsBlob(media.path);
  await apiFetch("Instagram Reel upload", `${META_RUPLOAD_BASE}/ig-api-upload/${META_GRAPH_VERSION}/${container.id}`, {
    method: "POST",
    headers: {
      Authorization: `OAuth ${await getMetaToken()}`,
      offset: "0",
      file_size: String(file.size),
      "Content-Type": "application/octet-stream",
    },
    body: file,
  });
  return container.id;
}

async function createImageContainer(post: Post, media: PostMedia, igUserId: string): Promise<string> {
  const imageUrl = await createPublicMediaUrl(await jpegCopy(post, media.path));
  const container = await metaPost("Instagram image start", `${igUserId}/media`, { image_url: imageUrl, caption: composeCaption(post) }, idSchema);
  return container.id;
}

export async function publishToInstagram(post: Post, media: PostMedia): Promise<PublishResult> {
  const igUserId = requireMetaId("instagramUserId", "Instagram business account ID");
  await assertPublishingQuota(igUserId);
  const containerId = media.kind === "video" ? await uploadReel(post, media, igUserId) : await createImageContainer(post, media, igUserId);

  await pollUntil(
    "Instagram media",
    async () => {
      const { status_code, status } = await metaGet(
        "Instagram media status",
        containerId,
        { fields: "status_code,status" },
        z.object({ status_code: z.string(), status: z.string().optional() }),
      );
      if (status_code === "ERROR" || status_code === "EXPIRED") throw new Error(`Instagram could not process the media: ${status ?? status_code}`);
      return status_code === "FINISHED" ? true : null;
    },
    { intervalMs: INSTAGRAM_POLL_INTERVAL_MS },
  );

  const published = await metaPost("Instagram publish", `${igUserId}/media_publish`, { creation_id: containerId }, idSchema);
  const { permalink } = await metaGet("Instagram permalink", published.id, { fields: "permalink" }, z.object({ permalink: z.string().optional() }));
  return { remoteId: published.id, remoteUrl: permalink ?? null };
}

export async function fetchInstagramStats(post: Post): Promise<PostStats> {
  const { data } = await metaGet(
    "Instagram stats",
    `${post.remoteId}/insights`,
    { metric: "views,reach,likes,comments,shares,saved" },
    insightsSchema,
  );
  return {
    views: metricValue(data, "views"),
    likes: metricValue(data, "likes"),
    comments: metricValue(data, "comments"),
    shares: metricValue(data, "shares"),
    saves: metricValue(data, "saved"),
    reach: metricValue(data, "reach"),
  };
}
