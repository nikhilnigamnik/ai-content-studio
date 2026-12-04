"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { ROUTES } from "@/config/routes";
import { enqueueJob } from "@/features/jobs/service";
import { toResult } from "@/lib/action-result";
import type { ActionResult } from "@/types/common";

import { requestImageInsights } from "./insights";
import { imageOperationSchema, type ImageOperation } from "./schema";
import { deleteImage, getImage, importImagePath, revertImage, updateImage } from "./service";

const idSchema = z.string().min(1);

export async function importImageAction(_previous: ActionResult<number>, formData: FormData): Promise<ActionResult<number>> {
  const parsed = z.string().trim().min(1, "Paste an image path").safeParse(formData.get("path"));
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  const result = await toResult(() => importImagePath(parsed.data));
  refresh();
  return result;
}

export async function editImageAction(imageId: string, operation: ImageOperation): Promise<ActionResult> {
  const parsedOperation = imageOperationSchema.safeParse(operation);
  if (!parsedOperation.success) return { success: false, error: parsedOperation.error.issues[0].message };
  const result = await toResult(() => {
    const image = getImage(idSchema.parse(imageId));
    if (image.status === "processing") throw new Error("An edit is already running on this image");
    updateImage(image.id, { status: "processing", error: null });
    enqueueJob("imageEdit", { imageId: image.id, operation: parsedOperation.data }, { maxAttempts: 1 });
  });
  refresh();
  return { success: result.success, error: result.error };
}

export async function revertImageAction(imageId: string): Promise<ActionResult> {
  const result = await toResult(() => revertImage(idSchema.parse(imageId)));
  refresh();
  return { success: result.success, error: result.error };
}

export async function deleteImageAction(imageId: string): Promise<ActionResult> {
  const result = await toResult(() => deleteImage(idSchema.parse(imageId)));
  if (!result.success) return { success: false, error: result.error };
  redirect(ROUTES.images);
}

export async function analyseImageAction(imageId: string): Promise<ActionResult> {
  const result = await toResult(() => requestImageInsights(idSchema.parse(imageId)));
  refresh();
  return { success: result.success, error: result.error };
}
