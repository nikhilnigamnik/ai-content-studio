"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { enqueueJob } from "@/features/jobs/service";
import { getAsset, updateAsset } from "@/features/media/service";
import type { ActionResult } from "@/types/common";

export async function reanalyseAction(assetId: string): Promise<ActionResult> {
  const parsed = z.string().min(1).safeParse(assetId);
  if (!parsed.success) return { success: false, error: "Unknown video" };
  if (getAsset(parsed.data).status !== "ready") return { success: false, error: "The video is not ready yet" };
  updateAsset(parsed.data, { insightsError: null });
  enqueueJob("insights", { assetId: parsed.data });
  refresh();
  return { success: true };
}
