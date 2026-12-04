"use server";

import { refresh } from "next/cache";

import type { ActionResult } from "@/types/common";

import { clearCache } from "./service";

export async function clearCacheAction(): Promise<ActionResult<number>> {
  try {
    const freed = await clearCache();
    refresh();
    return { success: true, data: freed };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Could not clear the cache" };
  }
}
