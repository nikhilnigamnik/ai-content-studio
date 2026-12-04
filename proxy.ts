import { NextResponse, type NextRequest } from "next/server";

import { LOCAL_HOSTNAMES, PUBLIC_PATH_PREFIXES, PUBLIC_RATE_LIMITS, TUNNEL_CLIENT_IP_HEADER } from "@/config/security";
import { RateLimiter } from "@/lib/rate-limit";

const limiter = new RateLimiter();

function hostnameOf(hostHeader: string | null): string {
  if (!hostHeader) return "";
  if (hostHeader.startsWith("[")) return hostHeader.slice(0, hostHeader.indexOf("]") + 1);
  return hostHeader.split(":")[0];
}

export function isLocalRequest(hostHeader: string | null, hasTunnelHeader: boolean): boolean {
  return !hasTunnelHeader && LOCAL_HOSTNAMES.has(hostnameOf(hostHeader));
}

// The dashboard can read any file on this Mac, so a tunnel must only expose public media and webhooks
export function proxy(request: NextRequest) {
  const isLocal = isLocalRequest(request.headers.get("host"), request.headers.has(TUNNEL_CLIENT_IP_HEADER));
  if (isLocal) return NextResponse.next();
  const prefix = PUBLIC_PATH_PREFIXES.find((candidate) => request.nextUrl.pathname.startsWith(candidate));
  if (!prefix) return new NextResponse("Not found", { status: 404 });
  const rule = PUBLIC_RATE_LIMITS[prefix as keyof typeof PUBLIC_RATE_LIMITS];
  const client = request.headers.get(TUNNEL_CLIENT_IP_HEADER) ?? "unknown";
  const result = limiter.check(`${prefix}${client}`, rule);
  if (result.isAllowed) return NextResponse.next();
  return new NextResponse("Too many requests", { status: 429, headers: { "Retry-After": String(result.retryAfterSec) } });
}
