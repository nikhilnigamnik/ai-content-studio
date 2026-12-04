import { NextResponse, type NextRequest } from "next/server";

import { LOCAL_HOSTNAMES, PUBLIC_PATH_PREFIXES, TUNNEL_CLIENT_IP_HEADER } from "@/config/security";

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
  const isPublicPath = PUBLIC_PATH_PREFIXES.some((prefix) => request.nextUrl.pathname.startsWith(prefix));
  if (isPublicPath) return NextResponse.next();
  return new NextResponse("Not found", { status: 404 });
}
