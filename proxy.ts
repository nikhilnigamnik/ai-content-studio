import { NextResponse, type NextRequest } from "next/server";

import {
  LOCAL_HOSTNAMES,
  PUBLIC_PATH_PREFIXES,
  PUBLIC_RATE_LIMITS,
  REMOTE_LOGIN_RATE_LIMIT,
  REMOTE_PAGE_RATE_LIMIT,
  REMOTE_SESSION_COOKIE,
  SERVER_ACTION_HEADER,
  TUNNEL_CLIENT_IP_HEADER,
} from "@/config/security";
import { classifyRemoteRequest, loginRedirectPath, remoteUrl } from "@/features/remote-access/guard";
import { hasValidSession } from "@/features/remote-access/session";
import { RateLimiter, type RateLimitRule } from "@/lib/rate-limit";

const limiter = new RateLimiter();

function hostnameOf(hostHeader: string | null): string {
  if (!hostHeader) return "";
  if (hostHeader.startsWith("[")) return hostHeader.slice(0, hostHeader.indexOf("]") + 1);
  return hostHeader.split(":")[0];
}

export function isLocalRequest(hostHeader: string | null, hasTunnelHeader: boolean): boolean {
  return !hasTunnelHeader && LOCAL_HOSTNAMES.has(hostnameOf(hostHeader));
}

function tooManyRequests(key: string, rule: RateLimitRule): NextResponse | null {
  const result = limiter.check(key, rule);
  if (result.isAllowed) return null;
  return new NextResponse("Too many requests", { status: 429, headers: { "Retry-After": String(result.retryAfterSec) } });
}

// The dashboard can read any file on this Mac, so through a tunnel everything but public media and
// webhooks needs a session from the dashboard password (see docs/decisions/2026-12-16-remote-access.md)
export async function proxy(request: NextRequest) {
  const isLocal = isLocalRequest(request.headers.get("host"), request.headers.has(TUNNEL_CLIENT_IP_HEADER));
  if (isLocal) return NextResponse.next();

  const client = request.headers.get(TUNNEL_CLIENT_IP_HEADER) ?? "unknown";
  const { pathname, search } = request.nextUrl;
  const decision = classifyRemoteRequest({
    pathname,
    method: request.method,
    isServerAction: request.headers.has(SERVER_ACTION_HEADER),
  });

  if (decision === "public") {
    const prefix = PUBLIC_PATH_PREFIXES.find((candidate) => pathname.startsWith(candidate)) as keyof typeof PUBLIC_RATE_LIMITS;
    return tooManyRequests(`${prefix}${client}`, PUBLIC_RATE_LIMITS[prefix]) ?? NextResponse.next();
  }

  const limited =
    tooManyRequests(`page:${client}`, REMOTE_PAGE_RATE_LIMIT) ??
    (decision === "login-attempt" ? tooManyRequests(`login:${client}`, REMOTE_LOGIN_RATE_LIMIT) : null);
  if (limited) return limited;
  if (decision === "open" || decision === "login-attempt") return NextResponse.next();

  if (await hasValidSession(request.cookies.get(REMOTE_SESSION_COOKIE)?.value)) return NextResponse.next();
  if ((request.method === "GET" || request.method === "HEAD") && !request.headers.has(SERVER_ACTION_HEADER)) {
    return NextResponse.redirect(remoteUrl(request.headers.get("host"), loginRedirectPath(pathname, search)), 307);
  }
  return new NextResponse("Sign in first", { status: 401 });
}
