import { z } from "zod";

import { PLATFORM_IDS } from "@/config/platforms";

export const generateDraftsSchema = z.object({
  source: z.object({ kind: z.enum(["edit", "image"]), id: z.string().min(1) }),
  platforms: z.array(z.enum(PLATFORM_IDS)).min(1, "Choose at least one platform"),
  note: z.string().trim().max(1000).default(""),
});

export const savePostSchema = z.object({
  postId: z.string().min(1),
  title: z.string().trim().max(200).nullable(),
  body: z.string().max(5000),
  hashtags: z.array(z.string().trim().min(1).max(100)).max(30),
  thumbnailId: z.string().nullable(),
});

export const schedulePostSchema = z.object({
  postId: z.string().min(1),
  scheduledAt: z.iso.datetime().nullable(),
});

export function parseHashtags(text: string): string[] {
  return [...new Set(text.split(/[\s,]+/).map((tag) => tag.replace(/^#+/, "").trim()).filter(Boolean))];
}
