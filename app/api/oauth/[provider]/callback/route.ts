import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { LOCAL_BASE_URL, OAUTH_PROVIDERS, OAUTH_STATE_COOKIE, type OAuthProvider } from "@/config/integrations";
import { ROUTES } from "@/config/routes";
import { checkGoogleConnection } from "@/features/connections/google";
import { checkLinkedInConnection } from "@/features/connections/linkedin";
import { exchangeCode, storeTokens } from "@/features/connections/oauth";

const stateSchema = z.object({ provider: z.string(), state: z.string(), verifier: z.string() });

function backToSettings(request: NextRequest, query: string): NextResponse {
  const response = NextResponse.redirect(new URL(`${ROUTES.settings}?${query}`, LOCAL_BASE_URL));
  response.cookies.delete({ name: OAUTH_STATE_COOKIE, path: "/api/oauth" });
  return response;
}

export async function GET(request: NextRequest, { params }: RouteContext<"/api/oauth/[provider]/callback">) {
  const { provider } = await params;
  if (!OAUTH_PROVIDERS.includes(provider as OAuthProvider)) return new Response("Unknown provider", { status: 404 });

  const url = request.nextUrl;
  const denied = url.searchParams.get("error_description") ?? url.searchParams.get("error");
  if (denied) return backToSettings(request, `error=${encodeURIComponent(denied)}`);

  const saved = stateSchema.safeParse(JSON.parse(request.cookies.get(OAUTH_STATE_COOKIE)?.value ?? "{}"));
  const code = url.searchParams.get("code");
  if (!saved.success || saved.data.provider !== provider || saved.data.state !== url.searchParams.get("state") || !code) {
    return backToSettings(request, "error=The+sign-in+expired+or+did+not+match.+Try+again.");
  }

  try {
    const tokens = await exchangeCode(provider as OAuthProvider, code, saved.data.verifier);
    await storeTokens(provider as OAuthProvider, tokens);
    const account =
      provider === "google" ? await checkGoogleConnection() : await checkLinkedInConnection(tokens.expires_in);
    return backToSettings(request, `connected=${encodeURIComponent(account)}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Connection failed";
    return backToSettings(request, `error=${encodeURIComponent(message)}`);
  }
}
