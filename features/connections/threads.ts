import { z } from "zod";

import { THREADS_API_BASE, THREADS_REFRESH_URL } from "@/config/platforms";
import { SECRET_KEYS } from "@/config/settings-fields";
import { getSettings, saveSettings } from "@/features/settings/service";
import { requireSecret, setSecret } from "@/lib/secrets";

import { apiFetch, getConnection, setConnection } from "./service";

const THREADS_TOKEN_LIFETIME_DAYS = 60;
// Refresh well before expiry; Threads tokens can only be refreshed while still valid
const THREADS_REFRESH_AFTER_DAYS = 45;
const DAY_MS = 86_400_000;

export async function getThreadsAccessToken(): Promise<string> {
  return requireSecret(SECRET_KEYS.threadsAccessToken, "Threads access token");
}

export function threadsUserId(): string {
  const userId = getSettings("integrations").threads.userId;
  if (!userId) throw new Error("Check the Threads connection in Settings first");
  return userId;
}

const meSchema = z.object({ id: z.string(), username: z.string().optional() });

export async function checkThreadsConnection(): Promise<string> {
  const token = await getThreadsAccessToken();
  const response = await apiFetch("Threads profile lookup", `${THREADS_API_BASE}/me?fields=id,username&access_token=${encodeURIComponent(token)}`);
  const me = meSchema.parse(await response.json());
  const integrations = getSettings("integrations");
  saveSettings("integrations", { ...integrations, threads: { userId: me.id } });
  const account = `Threads: @${me.username ?? me.id}`;
  const previous = getConnection("threads");
  setConnection("threads", {
    account,
    externalId: me.id,
    expiresAt: previous?.expiresAt ?? new Date(Date.now() + THREADS_TOKEN_LIFETIME_DAYS * DAY_MS).toISOString(),
  });
  return account;
}

const refreshSchema = z.object({ access_token: z.string(), expires_in: z.number() });

export async function refreshThreadsTokenIfDue(): Promise<boolean> {
  const connection = getConnection("threads");
  if (!connection) return false;
  const ageDays = (Date.now() - new Date(connection.connectedAt).getTime()) / DAY_MS;
  if (ageDays < THREADS_REFRESH_AFTER_DAYS) return false;

  const token = await getThreadsAccessToken();
  const response = await apiFetch(
    "Threads token refresh",
    `${THREADS_REFRESH_URL}?grant_type=th_refresh_token&access_token=${encodeURIComponent(token)}`,
  );
  const refreshed = refreshSchema.parse(await response.json());
  await setSecret(SECRET_KEYS.threadsAccessToken, refreshed.access_token);
  setConnection("threads", {
    ...connection,
    expiresAt: new Date(Date.now() + refreshed.expires_in * 1000).toISOString(),
  });
  return true;
}
