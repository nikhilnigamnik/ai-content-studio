import { ROUTES } from "@/config/routes";
import { PUBLIC_PATH_PREFIXES, REMOTE_OPEN_PATH_PREFIXES, REMOTE_OPEN_PATHS } from "@/config/security";

export type RemoteDecision = "public" | "login-attempt" | "open" | "needs-session";

interface RemoteRequest {
  pathname: string;
  method: string;
  isServerAction: boolean;
}

function isReadMethod(method: string): boolean {
  return method === "GET" || method === "HEAD";
}

// What a request that came through the tunnel may do before its session is checked
export function classifyRemoteRequest({ pathname, method, isServerAction }: RemoteRequest): RemoteDecision {
  if (isServerAction) return "needs-session";
  if (PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return "public";
  if (pathname === ROUTES.remoteLogin) return method === "POST" ? "login-attempt" : "needs-session";
  const isOpenPath = REMOTE_OPEN_PATHS.includes(pathname) || REMOTE_OPEN_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (isOpenPath && isReadMethod(method)) return "open";
  return "needs-session";
}

// Redirects need the public address: Next.js would resolve a relative Location against the local one.
// Tunnels only serve HTTPS, and the host is whatever the visitor's browser asked for.
export function remoteUrl(hostHeader: string | null, path: string, isTunnel = true): URL {
  return new URL(path, `${isTunnel ? "https" : "http"}://${hostHeader ?? "localhost"}`);
}

export function loginRedirectPath(pathname: string, search: string, error?: string): string {
  const params = new URLSearchParams();
  if (pathname !== ROUTES.home) params.set("next", `${pathname}${search}`);
  if (error) params.set("error", error);
  const query = params.toString();
  return query ? `${ROUTES.login}?${query}` : ROUTES.login;
}
