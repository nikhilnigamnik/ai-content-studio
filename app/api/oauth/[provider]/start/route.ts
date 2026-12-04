import { NextResponse } from "next/server";

import { LOCAL_BASE_URL, OAUTH_PROVIDERS, OAUTH_STATE_COOKIE, type OAuthProvider } from "@/config/integrations";
import { ROUTES } from "@/config/routes";
import { startOAuth } from "@/features/connections/oauth";

const STATE_COOKIE_MAX_AGE_SEC = 600;

export async function GET(request: Request, { params }: RouteContext<"/api/oauth/[provider]/start">) {
  const { provider } = await params;
  if (!OAUTH_PROVIDERS.includes(provider as OAuthProvider)) return new Response("Unknown provider", { status: 404 });

  try {
    const { url, state, verifier } = startOAuth(provider as OAuthProvider);
    const response = NextResponse.redirect(url);
    response.cookies.set(OAUTH_STATE_COOKIE, JSON.stringify({ provider, state, verifier }), {
      httpOnly: true,
      sameSite: "lax",
      path: "/api/oauth",
      maxAge: STATE_COOKIE_MAX_AGE_SEC,
    });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start the connection";
    return NextResponse.redirect(new URL(`${ROUTES.settings}?error=${encodeURIComponent(message)}`, LOCAL_BASE_URL));
  }
}
