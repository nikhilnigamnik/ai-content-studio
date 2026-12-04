"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { enqueueJob } from "@/features/jobs/service";
import { toResult } from "@/lib/action-result";
import type { ActionResult } from "@/types/common";

import { deleteThumbnail, getThumbnail, recomposeWithHeadline } from "./service";

const idSchema = z.string().min(1);

export async function generateThumbnailsAction(editId: string): Promise<ActionResult> {
  enqueueJob("thumbnails", { editId: idSchema.parse(editId) });
  return { success: true };
}

export async function enhanceThumbnailAction(thumbnailId: string): Promise<ActionResult> {
  const result = await toResult(() => {
    const thumbnail = getThumbnail(idSchema.parse(thumbnailId));
    enqueueJob("thumbnails", { editId: thumbnail.editId, thumbnailId, shouldEnhance: true });
  });
  return { success: result.success, error: result.error };
}

export async function retitleThumbnailAction(thumbnailId: string, headline: string): Promise<ActionResult> {
  const text = z.string().trim().min(1, "Enter a headline").max(60).safeParse(headline);
  if (!text.success) return { success: false, error: text.error.issues[0].message };
  const result = await toResult(() => recomposeWithHeadline(idSchema.parse(thumbnailId), text.data));
  refresh();
  return { success: result.success, error: result.error };
}

export async function deleteThumbnailAction(thumbnailId: string): Promise<ActionResult> {
  const result = await toResult(() => deleteThumbnail(idSchema.parse(thumbnailId)));
  refresh();
  return { success: result.success, error: result.error };
}
