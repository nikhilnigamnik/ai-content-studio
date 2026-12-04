"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/types/common";

import { importMusicPath, removeMusicTrack } from "./service";

const importSchema = z.object({ path: z.string().trim().min(1, "Enter a music file or folder path") });

export async function importMusicAction(
  _previous: ActionResult<number>,
  formData: FormData,
): Promise<ActionResult<number>> {
  const parsed = importSchema.safeParse({ path: formData.get("path") });
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  try {
    const added = await importMusicPath(parsed.data.path);
    refresh();
    return { success: true, data: added };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Import failed" };
  }
}

export async function removeMusicTrackAction(trackId: string): Promise<ActionResult> {
  const parsed = z.string().min(1).safeParse(trackId);
  if (!parsed.success) return { success: false, error: "Unknown track" };
  removeMusicTrack(parsed.data);
  refresh();
  return { success: true };
}
