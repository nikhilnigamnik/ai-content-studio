import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { REMOTE_SECRET_CACHE_MS, REMOTE_SESSION_DAYS } from "@/config/security";
import { SECRET_KEYS } from "@/config/settings-fields";
import { getSecret, setSecret } from "@/lib/secrets";

const SESSION_LIFETIME_MS = REMOTE_SESSION_DAYS * 24 * 60 * 60_000;

export interface RemoteSecrets {
  password: string;
  sessionKey: string;
}

let cached: { secrets: RemoteSecrets | null; loadedAt: number } | null = null;

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export function passwordMatches(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected));
}

// Signing with the password mixed in means changing the password ends every session
function signingSecret(secrets: RemoteSecrets): string {
  return createHmac("sha256", secrets.sessionKey).update(secrets.password).digest("hex");
}

function sign(payload: string, secrets: RemoteSecrets): string {
  return createHmac("sha256", signingSecret(secrets)).update(payload).digest("base64url");
}

export function createSessionToken(secrets: RemoteSecrets, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ e: now + SESSION_LIFETIME_MS })).toString("base64url");
  return `${payload}.${sign(payload, secrets)}`;
}

export function isValidSessionToken(token: string, secrets: RemoteSecrets, now = Date.now()): boolean {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return false;
  const expected = Buffer.from(sign(payload, secrets));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  try {
    const { e } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { e: unknown };
    return typeof e === "number" && e > now;
  } catch {
    return false;
  }
}

// Null until a dashboard password is set in Settings, which keeps remote access closed
export async function loadRemoteSecrets(now = Date.now()): Promise<RemoteSecrets | null> {
  if (cached && now - cached.loadedAt < REMOTE_SECRET_CACHE_MS) return cached.secrets;
  const password = await getSecret(SECRET_KEYS.remotePassword);
  let secrets: RemoteSecrets | null = null;
  if (password) {
    let sessionKey = await getSecret(SECRET_KEYS.remoteSessionKey);
    if (!sessionKey) {
      sessionKey = randomBytes(32).toString("hex");
      await setSecret(SECRET_KEYS.remoteSessionKey, sessionKey);
    }
    secrets = { password, sessionKey };
  }
  cached = { secrets, loadedAt: now };
  return secrets;
}

export function clearRemoteSecretsCache(): void {
  cached = null;
}

export async function hasValidSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const secrets = await loadRemoteSecrets();
  return secrets !== null && isValidSessionToken(token, secrets);
}
