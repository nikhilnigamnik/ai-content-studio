"use server";

import fs from "node:fs/promises";

import { refresh } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/types/common";

import { deleteAsset, retryAsset } from "./remove";
import { importMediaFile, isVideoFile, listFilesRecursive, scanInbox } from "./service";

const importSchema = z.object({ path: z.string().trim().min(1, "Enter a file or folder path") });

export async function importPathAction(
  _previous: ActionResult<number>,
  formData: FormData,
): Promise<ActionResult<number>> {
  const parsed = importSchema.safeParse({ path: formData.get("path") });
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };

  const target = parsed.data.path;
  const stat = await fs.stat(target).catch(() => null);
  if (!stat) return { success: false, error: "That path does not exist" };

  const files = stat.isDirectory() ? (await listFilesRecursive(target)).filter(isVideoFile) : [target];
  if (files.length === 0 || !files.every(isVideoFile)) {
    return { success: false, error: "No supported video files found at that path" };
  }

  let imported = 0;
  for (const file of files) {
    const result = await importMediaFile(file);
    if (result.isNew) imported += 1;
  }
  refresh();
  return { success: true, data: imported };
}

export async function scanInboxAction(): Promise<ActionResult<number>> {
  const imported = await scanInbox();
  refresh();
  return { success: true, data: imported };
}

const assetIdSchema = z.string().min(1);

async function runAssetAction(assetId: string, action: (id: string) => Promise<void> | void): Promise<ActionResult> {
  const parsed = assetIdSchema.safeParse(assetId);
  if (!parsed.success) return { success: false, error: "Unknown video" };
  try {
    await action(parsed.data);
    refresh();
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Something went wrong" };
  }
}

export async function deleteAssetAction(assetId: string): Promise<ActionResult> {
  return runAssetAction(assetId, deleteAsset);
}

export async function retryAssetAction(assetId: string): Promise<ActionResult> {
  return runAssetAction(assetId, retryAsset);
}
