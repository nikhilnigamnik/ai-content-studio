// Keychain service name under which every Studio credential is stored
export const KEYCHAIN_SERVICE = "studio.local";
export const SECURITY_CLI = "/usr/bin/security";

// Requests arriving through a tunnel may only reach these routes
export const PUBLIC_PATH_PREFIXES = ["/api/public/", "/api/webhooks/"];

// Per client address, for requests through the tunnel. Webhooks get more room because a
// WhatsApp campaign sends a burst of delivery and read receipts from Meta's servers.
export const PUBLIC_RATE_LIMITS = {
  "/api/public/": { limit: 120, windowMs: 60_000 },
  "/api/webhooks/": { limit: 1200, windowMs: 60_000 },
} as const;
export const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost", "[::1]"]);
// Header Cloudflare adds to every request that came through the tunnel
export const TUNNEL_CLIENT_IP_HEADER = "cf-connecting-ip";

// Without a session, the tunnel only serves these to GET: the login page and the static files it needs
export const REMOTE_OPEN_PATHS = ["/login", "/favicon.ico"];
export const REMOTE_OPEN_PATH_PREFIXES = ["/_next/static/"];
// Next.js runs a Server Action posted to any page, so a request carrying this header always needs a session
export const SERVER_ACTION_HEADER = "next-action";
export const REMOTE_SESSION_COOKIE = "studio_session";
export const REMOTE_SESSION_DAYS = 30;
export const REMOTE_PASSWORD_MIN_LENGTH = 12;
// Per client address: page loads, and password attempts (any POST to the login page)
export const REMOTE_PAGE_RATE_LIMIT = { limit: 600, windowMs: 60_000 } as const;
export const REMOTE_LOGIN_RATE_LIMIT = { limit: 10, windowMs: 15 * 60_000 } as const;
// How long the proxy reuses the Keychain password and session key before reading them again
export const REMOTE_SECRET_CACHE_MS = 30_000;
