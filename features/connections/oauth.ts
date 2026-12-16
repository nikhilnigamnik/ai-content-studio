import { createHash, randomBytes } from "node:crypto";

import { z } from "zod";

import { LOCAL_BASE_URL, OAUTH_CONFIG, LINKEDIN_ORGANIZATION_SCOPES, type OAuthProvider } from "@/config/integrations";
import { SECRET_KEYS } from "@/config/settings-fields";
import { ROUTES } from "@/config/routes";
import { PermanentJobError } from "@/features/jobs/errors";
import { getSettings } from "@/features/settings/service";
import { requireSecret, setSecret } from "@/lib/secrets";

import { apiFetch } from "./service";

const CLIENT_SECRET_KEYS: Record<OAuthProvider, string> = {
  google: SECRET_KEYS.googleClientSecret,
  linkedin: SECRET_KEYS.linkedinClientSecret,
};

const tokenResponseSchema = z.object({
  access_token: z.string(),
  expires_in: z.number().optional(),
  refresh_token: z.string().optional(),
  refresh_token_expires_in: z.number().optional(),
});

export type TokenResponse = z.infer<typeof tokenResponseSchema>;

export interface OAuthStart {
  url: string;
  state: string;
  verifier: string;
}

export function redirectUri(provider: OAuthProvider): string {
  return `${LOCAL_BASE_URL}${ROUTES.oauthCallback(provider)}`;
}

function clientId(provider: OAuthProvider): string {
  const id = getSettings("integrations")[provider].clientId;
  if (!id) throw new PermanentJobError(`Add the ${provider} client ID in Settings first`);
  return id;
}

function base64Url(buffer: Buffer): string {
  return buffer.toString("base64url");
}

function scopesFor(provider: OAuthProvider): string[] {
  const { scopes } = OAUTH_CONFIG[provider];
  if (provider === "linkedin" && getSettings("integrations").linkedin.postAs === "organization") {
    return [...scopes, ...LINKEDIN_ORGANIZATION_SCOPES];
  }
  return scopes;
}

export function startOAuth(provider: OAuthProvider): OAuthStart {
  const config = OAUTH_CONFIG[provider];
  const state = base64Url(randomBytes(24));
  const verifier = base64Url(randomBytes(48));
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId(provider),
    redirect_uri: redirectUri(provider),
    scope: scopesFor(provider).join(" "),
    state,
    ...config.extraAuthParams,
  });
  if (config.usesPkce) {
    params.set("code_challenge", base64Url(createHash("sha256").update(verifier).digest()));
    params.set("code_challenge_method", "S256");
  }
  return { url: `${config.authorizeUrl}?${params}`, state, verifier };
}

async function requestToken(provider: OAuthProvider, body: Record<string, string>): Promise<TokenResponse> {
  const response = await apiFetch(`${provider} token request`, OAUTH_CONFIG[provider].tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId(provider),
      client_secret: await requireSecret(CLIENT_SECRET_KEYS[provider], `${provider} client secret`),
      ...body,
    }),
  });
  return tokenResponseSchema.parse(await response.json());
}

export async function exchangeCode(provider: OAuthProvider, code: string, verifier: string): Promise<TokenResponse> {
  const body: Record<string, string> = { grant_type: "authorization_code", code, redirect_uri: redirectUri(provider) };
  if (OAUTH_CONFIG[provider].usesPkce) body.code_verifier = verifier;
  return requestToken(provider, body);
}

export async function refreshToken(provider: OAuthProvider, token: string): Promise<TokenResponse> {
  return requestToken(provider, { grant_type: "refresh_token", refresh_token: token });
}

export async function storeTokens(provider: OAuthProvider, tokens: TokenResponse): Promise<void> {
  if (provider === "google") {
    if (!tokens.refresh_token) throw new Error("Google did not return a refresh token. Remove Studio's access in your Google account and connect again.");
    await setSecret(SECRET_KEYS.googleRefreshToken, tokens.refresh_token);
    return;
  }
  await setSecret(SECRET_KEYS.linkedinAccessToken, tokens.access_token);
  if (tokens.refresh_token) await setSecret(SECRET_KEYS.linkedinRefreshToken, tokens.refresh_token);
}
