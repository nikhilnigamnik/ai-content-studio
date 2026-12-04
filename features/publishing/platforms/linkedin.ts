import fs from "node:fs";

import { z } from "zod";

import { LINKEDIN_API_BASE } from "@/config/platforms";
import { linkedInAuthor, linkedInHeaders } from "@/features/connections/linkedin";
import { apiFetch } from "@/features/connections/service";
import type { Post } from "@/lib/db-schema-platform";

import { pollUntil } from "../poll";
import type { PostMedia, PublishResult } from "../service";
import type { PostStats } from "../types";

// LinkedIn's "little text" format treats these characters as markup
const RESERVED = /[|{}@[\]()<>#\\*_~]/g;

export function escapeLittleText(text: string): string {
  return text.replace(RESERVED, (char) => `\\${char}`);
}

export function linkedInCommentary(body: string, hashtags: string[]): string {
  const tags = hashtags.map((tag) => `{hashtag|\\#|${escapeLittleText(tag.replace(/^#/, ""))}}`).join(" ");
  const text = escapeLittleText(body.trim());
  return tags ? `${text}\n\n${tags}` : text;
}

const videoInitSchema = z.object({
  value: z.object({
    video: z.string(),
    uploadToken: z.string().default(""),
    uploadInstructions: z.array(z.object({ uploadUrl: z.string(), firstByte: z.number(), lastByte: z.number() })),
    thumbnailUploadUrl: z.string().optional(),
  }),
});

const imageInitSchema = z.object({ value: z.object({ uploadUrl: z.string(), image: z.string() }) });

async function uploadVideo(media: PostMedia, owner: string, headers: Record<string, string>): Promise<string> {
  const file = await fs.openAsBlob(media.path);
  const init = await apiFetch("LinkedIn video upload start", `${LINKEDIN_API_BASE}/rest/videos?action=initializeUpload`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      initializeUploadRequest: { owner, fileSizeBytes: file.size, uploadCaptions: false, uploadThumbnail: Boolean(media.thumbnailPath) },
    }),
  });
  const { value } = videoInitSchema.parse(await init.json());

  const partIds: string[] = [];
  for (const part of value.uploadInstructions) {
    const response = await apiFetch("LinkedIn video upload", part.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/octet-stream" },
      body: file.slice(part.firstByte, part.lastByte + 1),
    });
    const etag = response.headers.get("etag");
    if (!etag) throw new Error("LinkedIn did not confirm an uploaded part");
    partIds.push(etag);
  }
  if (value.thumbnailUploadUrl && media.thumbnailPath) {
    await apiFetch("LinkedIn thumbnail upload", value.thumbnailUploadUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/octet-stream" },
      body: await fs.openAsBlob(media.thumbnailPath),
    });
  }

  await apiFetch("LinkedIn video upload finish", `${LINKEDIN_API_BASE}/rest/videos?action=finalizeUpload`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ finalizeUploadRequest: { video: value.video, uploadToken: value.uploadToken, uploadedPartIds: partIds } }),
  });

  await pollUntil("LinkedIn video", async () => {
    const response = await apiFetch("LinkedIn video status", `${LINKEDIN_API_BASE}/rest/videos/${encodeURIComponent(value.video)}`, { headers });
    const { status } = z.object({ status: z.string() }).parse(await response.json());
    if (status === "PROCESSING_FAILED") throw new Error("LinkedIn could not process the video");
    return status === "AVAILABLE" ? true : null;
  });
  return value.video;
}

async function uploadImage(media: PostMedia, owner: string, headers: Record<string, string>): Promise<string> {
  const init = await apiFetch("LinkedIn image upload start", `${LINKEDIN_API_BASE}/rest/images?action=initializeUpload`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ initializeUploadRequest: { owner } }),
  });
  const { value } = imageInitSchema.parse(await init.json());
  await apiFetch("LinkedIn image upload", value.uploadUrl, {
    method: "PUT",
    headers: { Authorization: headers.Authorization, "Content-Type": "application/octet-stream" },
    body: await fs.openAsBlob(media.path),
  });
  return value.image;
}

export async function publishToLinkedIn(post: Post, media: PostMedia): Promise<PublishResult> {
  const headers = await linkedInHeaders();
  const author = linkedInAuthor();
  const mediaUrn = media.kind === "video" ? await uploadVideo(media, author, headers) : await uploadImage(media, author, headers);

  const response = await apiFetch("LinkedIn post", `${LINKEDIN_API_BASE}/rest/posts`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      author,
      commentary: linkedInCommentary(post.body, post.hashtags),
      visibility: "PUBLIC",
      distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
      content: { media: { id: mediaUrn, ...(post.title ? { title: post.title } : {}) } },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }),
  });
  const postUrn = response.headers.get("x-restli-id");
  if (!postUrn) throw new Error("LinkedIn accepted the post but did not return its ID");
  return { remoteId: postUrn, remoteUrl: `https://www.linkedin.com/feed/update/${postUrn}` };
}

const socialActionsSchema = z.object({
  likesSummary: z.object({ totalLikes: z.number().optional() }).optional(),
  commentsSummary: z.object({ aggregatedTotalComments: z.number().optional() }).optional(),
});

// Reading counts needs LinkedIn's restricted social read permission; without it stats stay empty
export async function fetchLinkedInStats(post: Post): Promise<PostStats> {
  const headers = await linkedInHeaders();
  const response = await apiFetch("LinkedIn stats", `${LINKEDIN_API_BASE}/rest/socialActions/${encodeURIComponent(post.remoteId ?? "")}`, { headers });
  const actions = socialActionsSchema.parse(await response.json());
  return {
    views: null,
    likes: actions.likesSummary?.totalLikes ?? null,
    comments: actions.commentsSummary?.aggregatedTotalComments ?? null,
    shares: null,
    saves: null,
    reach: null,
  };
}
