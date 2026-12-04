import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import path from "node:path";

import { DATA_PATHS } from "@/config/paths";
import { SECRET_KEYS } from "@/config/settings-fields";
import { getSettings } from "@/features/settings/service";
import { getSecret, setSecret } from "@/lib/secrets";

// Threads and Instagram images fetch media from a URL, so a short-lived signed link is served through the tunnel
const LINK_LIFETIME_MS = 6 * 60 * 60_000;
let cachedKey: string | null = null;

async function signingKey(): Promise<string> {
  if (cachedKey) return cachedKey;
  const existing = await getSecret(SECRET_KEYS.mediaSigningKey);
  if (existing) {
    cachedKey = existing;
    return existing;
  }
  const created = randomBytes(32).toString("hex");
  await setSecret(SECRET_KEYS.mediaSigningKey, created);
  cachedKey = created;
  return created;
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function publicBaseUrl(): string {
  const base = getSettings("integrations").publicBaseUrl.replace(/\/+$/, "");
  if (!base.startsWith("https://")) {
    throw new Error("This needs a public HTTPS URL. Set up a Cloudflare Tunnel and add its URL in Settings > Connections.");
  }
  return base;
}

export async function createPublicMediaUrl(filePath: string, now = Date.now()): Promise<string> {
  const relative = path.relative(DATA_PATHS.root, filePath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("Only files Studio created can be shared publicly");
  const payload = Buffer.from(JSON.stringify({ p: relative, e: now + LINK_LIFETIME_MS })).toString("base64url");
  const token = `${payload}.${sign(payload, await signingKey())}`;
  return `${publicBaseUrl()}/api/public/media/${token}${path.extname(filePath)}`;
}

export async function resolvePublicMediaToken(tokenWithExtension: string, now = Date.now()): Promise<string | null> {
  const token = tokenWithExtension.replace(/\.[a-z0-9]+$/i, "");
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload, await signingKey()));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const { p, e } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { p: string; e: number };
    if (typeof p !== "string" || typeof e !== "number" || e < now) return null;
    const resolved = path.resolve(DATA_PATHS.root, p);
    return resolved.startsWith(DATA_PATHS.root + path.sep) ? resolved : null;
  } catch {
    return null;
  }
}
