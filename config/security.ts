// Keychain service name under which every Studio credential is stored
export const KEYCHAIN_SERVICE = "studio.local";
export const SECURITY_CLI = "/usr/bin/security";

// Requests arriving through a tunnel may only reach these routes
export const PUBLIC_PATH_PREFIXES = ["/api/public/", "/api/webhooks/"];
export const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost", "[::1]"]);
// Header Cloudflare adds to every request that came through the tunnel
export const TUNNEL_CLIENT_IP_HEADER = "cf-connecting-ip";
