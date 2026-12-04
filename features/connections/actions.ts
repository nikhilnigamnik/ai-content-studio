"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { checkCloudflareConnection } from "@/features/images/workers-ai";
import type { ActionResult } from "@/types/common";

import { checkGoogleConnection } from "./google";
import { checkLinkedInConnection } from "./linkedin";
import { checkMetaConnection } from "./meta";
import { setConnection, type ConnectionProvider } from "./service";
import { checkThreadsConnection } from "./threads";

const CHECKS: Record<ConnectionProvider, () => Promise<string>> = {
  google: checkGoogleConnection,
  linkedin: () => checkLinkedInConnection(),
  meta: checkMetaConnection,
  threads: checkThreadsConnection,
  cloudflare: checkCloudflareConnection,
};

const providerSchema = z.enum(["google", "linkedin", "meta", "threads", "cloudflare"]);

export async function checkConnectionAction(provider: string): Promise<ActionResult<string>> {
  const parsed = providerSchema.safeParse(provider);
  if (!parsed.success) return { success: false, error: "Unknown provider" };
  try {
    const account = await CHECKS[parsed.data]();
    refresh();
    return { success: true, data: account };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Connection check failed" };
  }
}

export async function disconnectAction(provider: string): Promise<ActionResult> {
  const parsed = providerSchema.safeParse(provider);
  if (!parsed.success) return { success: false, error: "Unknown provider" };
  setConnection(parsed.data, null);
  refresh();
  return { success: true };
}
