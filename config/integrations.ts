// Providers that sign in through an OAuth redirect back to this Mac
export const OAUTH_PROVIDERS = ["google", "linkedin"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

// The dashboard only listens on loopback, so OAuth redirects come back here
export const LOCAL_BASE_URL = process.env.STUDIO_BASE_URL ?? "http://127.0.0.1:3000";
