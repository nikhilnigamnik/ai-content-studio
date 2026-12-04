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
