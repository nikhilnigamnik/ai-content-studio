// Providers that sign in through an OAuth redirect back to this Mac
export const OAUTH_PROVIDERS = ["google", "linkedin"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

// The dashboard only listens on loopback, so OAuth redirects come back here
export const LOCAL_BASE_URL = process.env.STUDIO_BASE_URL ?? "http://127.0.0.1:3000";

export interface OAuthProviderConfig {
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string[];
  usesPkce: boolean;
  extraAuthParams: Record<string, string>;
}

export const OAUTH_CONFIG: Record<OAuthProvider, OAuthProviderConfig> = {
  google: {
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scopes: [
      "https://www.googleapis.com/auth/youtube.upload",
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
      "https://www.googleapis.com/auth/adwords",
    ],
    usesPkce: true,
    extraAuthParams: { access_type: "offline", prompt: "consent", include_granted_scopes: "true" },
  },
  linkedin: {
    authorizeUrl: "https://www.linkedin.com/oauth/v2/authorization",
    tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
    scopes: ["openid", "profile", "w_member_social"],
    usesPkce: false,
    extraAuthParams: {},
  },
};

export const LINKEDIN_ORGANIZATION_SCOPES = ["w_organization_social", "r_organization_social"];
export const OAUTH_STATE_COOKIE = "studio_oauth";

export const CLOUDFLARE_API_BASE = "https://api.cloudflare.com/client/v4";

export const GOOGLE_ADS_API_BASE = "https://googleads.googleapis.com/v26";
// Currencies whose budgets have no minor unit on Meta
export const ZERO_DECIMAL_CURRENCIES = ["JPY", "KRW", "VND", "CLP", "ISK", "TWD", "HUF"];
export const META_CITY_RADIUS_KM = 25;
export const AD_VIDEO_POLL_INTERVAL_MS = 15_000;
