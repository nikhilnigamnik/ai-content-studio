"use server";

import { refresh } from "next/cache";

import { recordAudit } from "@/features/audit/service";
import { getSettings, saveSettings } from "@/features/settings/service";
import { toResult } from "@/lib/action-result";
import type { ActionResult } from "@/types/common";

export async function setQueuePausedAction(isPaused: boolean): Promise<ActionResult> {
  const result = await toResult(() => {
    saveSettings("queue", { ...getSettings("queue"), isPaused });
    recordAudit("user", isPaused ? "queue.paused" : "queue.resumed");
  });
  refresh();
  return { success: result.success, error: result.error };
}
