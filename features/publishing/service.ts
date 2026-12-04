import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { and, asc, desc, eq, gte, inArray, lt } from "drizzle-orm";

import { EXPORT_FORMATS, type ExportFormatId } from "@/config/export-formats";
import { DATA_PATHS } from "@/config/paths";
import { PLATFORM_RULES, type PlatformId } from "@/config/platforms";
import { recordAudit } from "@/features/audit/service";
import { getEdit } from "@/features/edit-plan/service";
import { currentVersion, getImage, imageSize } from "@/features/images/service";
import { PermanentJobError } from "@/features/jobs/errors";
import { enqueueJob } from "@/features/jobs/service";
import { db } from "@/lib/db";
import { posts, thumbnails, type Post } from "@/lib/db-schema-platform";
import { env } from "@/lib/env";
import { runCommand } from "@/lib/process";

import { composeCaptionPreview } from "./caption";
import type { PostSource } from "./types";

export interface PostMedia {
  kind: "video" | "image";
  path: string;
  durationSec: number | null;
  width: number;
  height: number;
  thumbnailPath: string | null;
  thumbnailSec: number | null;
}

export interface PublishResult {
  remoteId: string;
  remoteUrl: string | null;
  warning?: string;
}

export interface PostCopy {
  title: string | null;
  body: string;
  hashtags: string[];
}

export function getPost(id: string): Post {
  const post = db.select().from(posts).where(eq(posts.id, id)).get();
  if (!post) throw new Error(`Post ${id} not found`);
  return post;
}

export function listPosts(statuses?: Post["status"][]): Post[] {
  const query = db.select().from(posts);
  const filtered = statuses ? query.where(inArray(posts.status, statuses)) : query;
  return filtered.orderBy(desc(posts.updatedAt)).all();
}

export function listPostsBetween(from: Date, to: Date): Post[] {
  return db
    .select()
    .from(posts)
    .where(and(gte(posts.scheduledAt, from), lt(posts.scheduledAt, to)))
    .orderBy(asc(posts.scheduledAt))
    .all();
}

export function listPostsForSource(source: PostSource): Post[] {
  const column = source.kind === "edit" ? posts.editId : posts.imageId;
  return db.select().from(posts).where(eq(column, source.id)).orderBy(desc(posts.createdAt)).all();
}

export function updatePost(id: string, values: Partial<Omit<Post, "id" | "createdAt">>): void {
  db.update(posts)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(posts.id, id))
    .run();
}

export interface DraftExtras {
  thumbnailId?: string | null;
  // A proposed time for the user to approve; a draft never publishes on its own
  scheduledAt?: Date | null;
}

export function createDraftPost(source: PostSource, platform: PlatformId, copy: PostCopy, extras: DraftExtras = {}): string {
  const id = randomUUID();
  db.insert(posts)
    .values({
      id,
      platform,
      editId: source.kind === "edit" ? source.id : null,
      imageId: source.kind === "image" ? source.id : null,
      title: copy.title,
      body: copy.body,
      hashtags: copy.hashtags,
      thumbnailId: extras.thumbnailId ?? null,
      scheduledAt: extras.scheduledAt ?? null,
    })
    .run();
  return id;
}

export function composeCaption(post: Pick<Post, "body" | "hashtags">): string {
  return composeCaptionPreview(post.body, post.hashtags.map((tag) => tag.replace(/^#/, "")));
}

export function validatePost(post: Post, media: PostMedia | null): string[] {
  const rules = PLATFORM_RULES[post.platform];
  const problems: string[] = [];
  const caption = composeCaption(post);
  if (caption.length > rules.captionLimit) problems.push(`${rules.label} captions are limited to ${rules.captionLimit} characters (now ${caption.length})`);
  if (post.hashtags.length > rules.maxHashtags) problems.push(`${rules.label} allows at most ${rules.maxHashtags} hashtags`);
  if (rules.titleLimit && post.platform === "youtube" && !post.title?.trim()) problems.push("YouTube needs a title");
  if (rules.titleLimit && (post.title?.length ?? 0) > rules.titleLimit) problems.push(`${rules.label} titles are limited to ${rules.titleLimit} characters`);
  if (post.platform === "youtube" && /[<>]/.test(post.title ?? "")) problems.push("YouTube titles cannot contain < or >");
  if (media?.kind === "image" && !rules.supportsImages) problems.push(`${rules.label} only takes videos here`);
  if (media?.kind === "video" && media.durationSec && media.durationSec > rules.maxVideoSec) {
    problems.push(`${rules.label} videos can be at most ${Math.round(rules.maxVideoSec / 60)} minutes`);
  }
  if (!media) problems.push("The video or image for this post is missing");
  return problems;
}

export async function resolvePostMedia(post: Post): Promise<PostMedia | null> {
  const thumbnail = post.thumbnailId ? db.select().from(thumbnails).where(eq(thumbnails.id, post.thumbnailId)).get() : undefined;
  if (post.editId) {
    const edit = getEdit(post.editId);
    const format = EXPORT_FORMATS[edit.formatId as ExportFormatId];
    if (!edit.outputPath || !format) return null;
    return {
      kind: "video",
      path: edit.outputPath,
      durationSec: edit.plan?.durationSec ?? null,
      width: format.width,
      height: format.height,
      thumbnailPath: thumbnail?.path ?? null,
      thumbnailSec: thumbnail?.frameSec ?? null,
    };
  }
  if (post.imageId) {
    const version = currentVersion(getImage(post.imageId));
    const size = await imageSize(version.path);
    return { kind: "image", path: version.path, durationSec: null, ...size, thumbnailPath: null, thumbnailSec: null };
  }
  return null;
}

// Instagram and Threads only take JPEG images
export async function jpegCopy(post: Post, sourcePath: string): Promise<string> {
  const dir = path.join(DATA_PATHS.work, "publish", post.id);
  await fs.mkdir(dir, { recursive: true });
  const target = path.join(dir, "image.jpg");
  await runCommand(env.FFMPEG_PATH, ["-y", "-i", sourcePath, "-q:v", "2", target]);
  return target;
}

export function schedulePost(postId: string, scheduledAt: Date | null): void {
  const post = getPost(postId);
  if (post.status === "publishing" || post.status === "published") throw new Error("This post has already gone out");
  const runAt = scheduledAt ?? new Date();
  updatePost(postId, { status: "scheduled", scheduledAt: runAt, error: null });
  // Publishing is public and not retried automatically, so a failed upload never posts twice
  enqueueJob("publish", { postId }, { runAfter: runAt, maxAttempts: 1 });
  recordAudit("user", scheduledAt ? "post.scheduled" : "post.approved", postId, { platform: post.platform, at: runAt.toISOString() });
}

export function unschedulePost(postId: string): void {
  const post = getPost(postId);
  if (post.status !== "scheduled" && post.status !== "failed") throw new Error("Only scheduled or failed posts can go back to draft");
  updatePost(postId, { status: "draft", scheduledAt: null });
  recordAudit("user", "post.unscheduled", postId, { platform: post.platform });
}

export function deletePost(postId: string): void {
  const post = getPost(postId);
  if (post.status === "publishing") throw new Error("This post is being published right now");
  db.delete(posts).where(eq(posts.id, postId)).run();
}

export type Publisher = (post: Post, media: PostMedia) => Promise<PublishResult>;

export async function runPublish(postId: string, publishers: Record<PlatformId, Publisher>): Promise<void> {
  const post = getPost(postId);
  // The post was moved back to draft, or rescheduled (a newer job will handle it)
  if (post.status !== "scheduled") return;
  if (post.scheduledAt && post.scheduledAt.getTime() > Date.now() + 60_000) return;

  const media = await resolvePostMedia(post);
  const problems = validatePost(post, media);
  if (problems.length > 0 || !media) throw new PermanentJobError(problems.join(". "));
  await fs.access(media.path).catch(() => {
    throw new PermanentJobError("The rendered file is missing. Render the edit again.");
  });

  updatePost(postId, { status: "publishing", error: null });
  const result = await publishers[post.platform](post, media);
  updatePost(postId, {
    status: "published",
    publishedAt: new Date(),
    remoteId: result.remoteId,
    remoteUrl: result.remoteUrl,
    error: result.warning ?? null,
  });
  recordAudit("system", "post.published", postId, { platform: post.platform, remoteId: result.remoteId, url: result.remoteUrl });
}

export function markPublishFailed(postId: string, error: string): void {
  updatePost(postId, { status: "failed", error });
  recordAudit("system", "post.failed", postId, { error });
}
