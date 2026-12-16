import { NextResponse, type NextRequest } from "next/server";

import { ROUTES } from "@/config/routes";
import { REMOTE_SESSION_COOKIE, REMOTE_SESSION_DAYS, TUNNEL_CLIENT_IP_HEADER } from "@/config/security";
import { recordAudit } from "@/features/audit/service";
import { loginRedirectPath, remoteUrl } from "@/features/remote-access/guard";
import { loginSchema, safeNextPath } from "@/features/remote-access/schema";
import { createSessionToken, loadRemoteSecrets, passwordMatches } from "@/features/remote-access/session";

// A plain form post, not a Server Action: the login page is reachable without a session
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const isTunnel = request.headers.has(TUNNEL_CLIENT_IP_HEADER);
  const seeOther = (path: string) => NextResponse.redirect(remoteUrl(request.headers.get("host"), path, isTunnel), 303);
  const parsed = loginSchema.safeParse({ password: form.get("password"), next: form.get("next") });
  const next = safeNextPath(parsed.success ? parsed.data.next : null);
  const back = (error: string) => seeOther(loginRedirectPath(next, "", error));
  if (!parsed.success) return back("missing");

  const secrets = await loadRemoteSecrets();
  if (!secrets) return back("off");

  const client = request.headers.get(TUNNEL_CLIENT_IP_HEADER);
  if (!passwordMatches(parsed.data.password, secrets.password)) {
    recordAudit("user", "remote.login_failed", client);
    return back("wrong");
  }

  recordAudit("user", "remote.login", client);
  const response = seeOther(next);
  response.cookies.set(REMOTE_SESSION_COOKIE, createSessionToken(secrets), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: ROUTES.home,
    maxAge: REMOTE_SESSION_DAYS * 24 * 60 * 60,
  });
  return response;
}
