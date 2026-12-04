import { z } from "zod";

import { SECRET_KEYS } from "@/config/settings-fields";
import { YOUTUBE_API_BASE } from "@/config/platforms";
import { requireSecret } from "@/lib/secrets";

import { refreshToken } from "./oauth";
import { apiFetch, setConnection } from "./service";

const EXPIRY_MARGIN_MS = 60_000;
let cached: { token: string; expiresAt: number } | null = null;

export async function getGoogleAccessToken(): Promise<string> {
  if (cached && cached.expiresAt - EXPIRY_MARGIN_MS > Date.now()) return cached.token;
  const refresh = await requireSecret(SECRET_KEYS.googleRefreshToken, "Google connection");
  const tokens = await refreshToken("google", refresh);
  cached = { token: tokens.access_token, expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000 };
  return cached.token;
}

export function clearGoogleTokenCache(): void {
  cached = null;
}

const channelsSchema = z.object({
  items: z.array(z.object({ id: z.string(), snippet: z.object({ title: z.string() }) })).default([]),
});

export async function checkGoogleConnection(): Promise<string> {
  clearGoogleTokenCache();
  const token = await getGoogleAccessToken();
  const response = await apiFetch("YouTube channel lookup", `${YOUTUBE_API_BASE}/channels?part=snippet&mine=true`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const channel = channelsSchema.parse(await response.json()).items[0];
  const account = channel ? `YouTube: ${channel.snippet.title}` : "Google account (no YouTube channel)";
  setConnection("google", { account, expiresAt: null, externalId: channel?.id ?? null });
  return account;
}
