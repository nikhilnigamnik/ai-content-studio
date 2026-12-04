"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { enqueueJob } from "@/features/jobs/service";
import { toResult } from "@/lib/action-result";
import type { ActionResult } from "@/types/common";

import { generatePostCopy } from "./copy";
import { generateDraftsSchema, savePostSchema, schedulePostSchema } from "./schema";
import { createDraftPost, deletePost, getPost, schedulePost, unschedulePost, updatePost } from "./service";

const idSchema = z.string().min(1);

export async function generateDraftsAction(input: z.input<typeof generateDraftsSchema>): Promise<ActionResult<number>> {
  const parsed = generateDraftsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const result = await toResult(async () => {
    const copies = await generatePostCopy(parsed.data.source, parsed.data.platforms, parsed.data.note);
    for (const platform of parsed.data.platforms) createDraftPost(parsed.data.source, platform, copies[platform]);
    return parsed.data.platforms.length;
  });
  refresh();
  return result;
}

export async function savePostAction(input: z.input<typeof savePostSchema>): Promise<ActionResult> {
  const parsed = savePostSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const { postId, ...values } = parsed.data;
  const result = await toResult(() => {
    const post = getPost(postId);
    if (post.status !== "draft" && post.status !== "failed") throw new Error("Move the post back to draft before editing");
    updatePost(postId, values);
  });
  refresh();
  return { success: result.success, error: result.error };
}

export async function schedulePostAction(input: z.input<typeof schedulePostSchema>): Promise<ActionResult> {
  const parsed = schedulePostSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const at = parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null;
  if (at && at.getTime() < Date.now() - 60_000) return { success: false, error: "Pick a time in the future" };
  const result = await toResult(() => schedulePost(parsed.data.postId, at));
  refresh();
  return { success: result.success, error: result.error };
}

export async function unschedulePostAction(postId: string): Promise<ActionResult> {
  const result = await toResult(() => unschedulePost(idSchema.parse(postId)));
  refresh();
  return { success: result.success, error: result.error };
}

export async function deletePostAction(postId: string): Promise<ActionResult> {
  const result = await toResult(() => deletePost(idSchema.parse(postId)));
  refresh();
  return { success: result.success, error: result.error };
}

export async function refreshStatsAction(): Promise<ActionResult> {
  enqueueJob("statsRefresh", {});
  return { success: true };
}

export async function performanceReportAction(): Promise<ActionResult> {
  enqueueJob("performanceReport", {});
  return { success: true };
}
