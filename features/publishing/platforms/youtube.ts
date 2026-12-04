import fs from "node:fs";

import { z } from "zod";

import { YOUTUBE_API_BASE, YOUTUBE_CATEGORY_ID, YOUTUBE_THUMBNAIL_URL, YOUTUBE_UPLOAD_URL } from "@/config/platforms";
import { getGoogleAccessToken } from "@/features/connections/google";
import { apiFetch } from "@/features/connections/service";
import type { Post } from "@/lib/db-schema-platform";

import type { PostMedia, PublishResult } from "../service";
import type { PostStats } from "../types";

const SHORTS_MAX_SEC = 180;
const TAGS_MAX_CHARS = 500;

export function youtubeTags(hashtags: string[]): string[] {
  const tags: string[] = [];
  let total = 0;
  for (const tag of hashtags.map((value) => value.replace(/^#/, ""))) {
    total += tag.length + 1;
    if (total > TAGS_MAX_CHARS) break;
    tags.push(tag);
  }
  return tags;
}

export async function publishToYouTube(post: Post, media: PostMedia): Promise<PublishResult> {
  if (media.kind !== "video") throw new Error("YouTube posts need a video");
  const token = await getGoogleAccessToken();
  const file = await fs.openAsBlob(media.path, { type: "video/mp4" });
  const hashtagLine = post.hashtags.map((tag) => (tag.startsWith("#") ? tag : `#${tag}`)).join(" ");

  const metadata = {
    snippet: {
      title: post.title ?? "",
      description: [post.body.trim(), hashtagLine].filter(Boolean).join("\n\n"),
      tags: youtubeTags(post.hashtags),
      categoryId: YOUTUBE_CATEGORY_ID,
    },
    status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
  };
  const init = await apiFetch("YouTube upload start", `${YOUTUBE_UPLOAD_URL}?uploadType=resumable&part=snippet,status`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Length": String(file.size),
      "X-Upload-Content-Type": "video/mp4",
    },
    body: JSON.stringify(metadata),
  });
  const uploadUrl = init.headers.get("location");
  if (!uploadUrl) throw new Error("YouTube did not return an upload address");

  const uploaded = await apiFetch("YouTube upload", uploadUrl, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "video/mp4" },
    body: file,
  });
  const { id } = z.object({ id: z.string() }).parse(await uploaded.json());

  const isShort = media.height >= media.width && (media.durationSec ?? 0) <= SHORTS_MAX_SEC;
  const remoteUrl = isShort ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`;

  let warning: string | undefined;
  if (media.thumbnailPath) {
    try {
      await apiFetch("YouTube thumbnail", `${YOUTUBE_THUMBNAIL_URL}?videoId=${id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg" },
        body: await fs.openAsBlob(media.thumbnailPath, { type: "image/jpeg" }),
      });
    } catch (error) {
      // Shorts only accept a custom thumbnail after processing finishes
      warning = `Posted, but the thumbnail was not set: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
  return { remoteId: id, remoteUrl, warning };
}

const statsSchema = z.object({
  items: z
    .array(
      z.object({
        statistics: z
          .object({ viewCount: z.string().optional(), likeCount: z.string().optional(), commentCount: z.string().optional() })
          .default({}),
      }),
    )
    .default([]),
});

const toNumber = (value: string | undefined): number | null => (value === undefined ? null : Number(value));

export async function fetchYouTubeStats(post: Post): Promise<PostStats> {
  const token = await getGoogleAccessToken();
  const response = await apiFetch("YouTube stats", `${YOUTUBE_API_BASE}/videos?part=statistics&id=${post.remoteId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const stats = statsSchema.parse(await response.json()).items[0]?.statistics;
  return {
    views: toNumber(stats?.viewCount),
    likes: toNumber(stats?.likeCount),
    comments: toNumber(stats?.commentCount),
    shares: null,
    saves: null,
    reach: null,
  };
}
