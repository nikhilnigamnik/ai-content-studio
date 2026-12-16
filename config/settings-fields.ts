import type { SettingsKey } from "@/features/settings/schema";

export type FieldType = "text" | "textarea" | "list" | "color" | "number" | "secret" | "select" | "checkbox";

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  hint?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  // Keychain account for secret fields
  secretKey?: string;
}

export interface SettingsSectionDef {
  id: string;
  title: string;
  description: string;
  settingsKey: SettingsKey;
  // Dot path inside the settings value, for sections that edit one part of it
  path?: string;
  fields: FieldDef[];
}

export const SECRET_KEYS = {
  googleClientSecret: "google.client_secret",
  googleRefreshToken: "google.refresh_token",
  linkedinClientSecret: "linkedin.client_secret",
  linkedinAccessToken: "linkedin.access_token",
  linkedinRefreshToken: "linkedin.refresh_token",
  metaSystemUserToken: "meta.system_user_token",
  metaAppSecret: "meta.app_secret",
  threadsAccessToken: "threads.access_token",
  cloudflareApiToken: "cloudflare.api_token",
  acoustidApiKey: "acoustid.api_key",
  acoustidUserKey: "acoustid.user_key",
  whatsappVerifyToken: "whatsapp.verify_token",
  mediaSigningKey: "media.signing_key",
  remotePassword: "remote.password",
  remoteSessionKey: "remote.session_key",
} as const;

export const BRAND_SECTIONS: SettingsSectionDef[] = [
  {
    id: "brand-voice",
    title: "Brand voice",
    description: "Claude follows this for every caption, title, headline, ad and message it writes.",
    settingsKey: "brandVoice",
    fields: [
      { name: "businessName", label: "Business name", type: "text" },
      { name: "description", label: "What the business does", type: "textarea" },
      { name: "audience", label: "Audience", type: "text", placeholder: "Young professionals in Mumbai who go out on weekends" },
      { name: "tone", label: "Tone of voice", type: "text", placeholder: "Energetic, warm, never cheesy" },
      { name: "language", label: "Language", type: "text" },
      { name: "keywords", label: "Keywords", type: "list", hint: "One per line or comma separated" },
      { name: "avoid", label: "Words and claims to avoid", type: "list" },
      { name: "defaultHashtags", label: "Hashtags to always include", type: "list" },
      { name: "callToAction", label: "Call to action", type: "text", placeholder: "Book your table" },
      { name: "website", label: "Website", type: "text" },
    ],
  },
  {
    id: "brand-kit",
    title: "Brand kit",
    description: "Colours, font and logo for thumbnails and image templates.",
    settingsKey: "brandKit",
    fields: [
      { name: "primaryColor", label: "Primary colour", type: "color" },
      { name: "secondaryColor", label: "Secondary colour", type: "color" },
      { name: "textColor", label: "Text colour", type: "color" },
      { name: "fontFamily", label: "Font", type: "text", hint: "Any font installed on this Mac" },
      { name: "logoPath", label: "Logo file (PNG with transparency)", type: "text", placeholder: "/Users/you/Brand/logo.png" },
    ],
  },
];

export const CONNECTION_SECTIONS: SettingsSectionDef[] = [
  {
    id: "google",
    title: "Google (YouTube and Google Ads)",
    description:
      "Create an OAuth client of type Web application in Google Cloud, enable the YouTube Data, YouTube Analytics and Google Ads APIs, and add the redirect URI shown below. Google Ads access depends on the Cloud project access level (Explorer or above for real accounts).",
    settingsKey: "integrations",
    path: "google",
    fields: [
      { name: "clientId", label: "OAuth client ID", type: "text" },
      { name: "clientSecret", label: "OAuth client secret", type: "secret", secretKey: SECRET_KEYS.googleClientSecret },
      { name: "adsCustomerId", label: "Google Ads customer ID", type: "text", placeholder: "1234567890" },
      { name: "adsLoginCustomerId", label: "Manager account ID (if any)", type: "text" },
    ],
  },
  {
    id: "linkedin",
    title: "LinkedIn",
    description: "Create an app at linkedin.com/developers with the Share on LinkedIn product (and Community Management for a company page). Add the redirect URI shown below.",
    settingsKey: "integrations",
    path: "linkedin",
    fields: [
      { name: "clientId", label: "Client ID", type: "text" },
      { name: "clientSecret", label: "Client secret", type: "secret", secretKey: SECRET_KEYS.linkedinClientSecret },
      {
        name: "postAs",
        label: "Post as",
        type: "select",
        options: [
          { value: "member", label: "My profile" },
          { value: "organization", label: "Company page" },
        ],
      },
      { name: "organizationUrn", label: "Company page URN", type: "text", placeholder: "urn:li:organization:12345" },
      {
        name: "accessToken",
        label: "Access token (optional)",
        type: "secret",
        secretKey: SECRET_KEYS.linkedinAccessToken,
        hint: "If LinkedIn will not redirect back to this Mac, paste a token from the LinkedIn token generator, then Check connection",
      },
    ],
  },
  {
    id: "meta",
    title: "Meta (Instagram, Facebook ads, WhatsApp)",
    description:
      "In Meta Business Suite create a system user, assign it your Page, Instagram account, ad account and WhatsApp account, and generate a token with the permissions listed in the README.",
    settingsKey: "integrations",
    path: "meta",
    fields: [
      { name: "systemUserToken", label: "System user access token", type: "secret", secretKey: SECRET_KEYS.metaSystemUserToken },
      { name: "pageId", label: "Facebook Page ID", type: "text" },
      { name: "instagramUserId", label: "Instagram business account ID", type: "text", hint: "Filled in by Check connection if left empty" },
      { name: "adAccountId", label: "Ad account ID", type: "text", placeholder: "act_1234567890" },
      { name: "wabaId", label: "WhatsApp Business account ID", type: "text" },
      { name: "appSecret", label: "App secret (for WhatsApp webhooks)", type: "secret", secretKey: SECRET_KEYS.metaAppSecret },
    ],
  },
  {
    id: "threads",
    title: "Threads",
    description: "Generate a long-lived Threads user token in your Meta app's Threads use case settings.",
    settingsKey: "integrations",
    path: "threads",
    fields: [
      { name: "accessToken", label: "Threads access token", type: "secret", secretKey: SECRET_KEYS.threadsAccessToken },
      { name: "userId", label: "Threads user ID", type: "text", hint: "Filled in by Check connection if left empty" },
    ],
  },
  {
    id: "cloudflare",
    title: "Cloudflare Workers AI (image models)",
    description: "Used for AI image editing and thumbnail enhancement. Create an API token with Workers AI permission.",
    settingsKey: "integrations",
    path: "cloudflare",
    fields: [
      { name: "accountId", label: "Account ID", type: "text" },
      { name: "apiToken", label: "API token", type: "secret", secretKey: SECRET_KEYS.cloudflareApiToken },
    ],
  },
  {
    id: "public-url",
    title: "Public URL and webhooks",
    description:
      "Threads needs media at a public HTTPS address, and WhatsApp delivery tracking needs a webhook. Run a Cloudflare Tunnel to this Mac and enter its URL. Everything else works without it.",
    settingsKey: "integrations",
    fields: [
      { name: "publicBaseUrl", label: "Public base URL", type: "text", placeholder: "https://studio.example.com" },
      {
        name: "remotePassword",
        label: "Dashboard password for the public URL",
        type: "secret",
        secretKey: SECRET_KEYS.remotePassword,
        hint: "Anyone with this password can use the whole dashboard through the tunnel. At least 12 characters. Changing it signs everyone out.",
      },
      { name: "whatsappVerifyToken", label: "WhatsApp webhook verify token", type: "secret", secretKey: SECRET_KEYS.whatsappVerifyToken },
      { name: "acoustidApiKey", label: "AcoustID application key (music identification)", type: "secret", secretKey: SECRET_KEYS.acoustidApiKey },
      { name: "acoustidUserKey", label: "AcoustID user key", type: "secret", secretKey: SECRET_KEYS.acoustidUserKey },
    ],
  },
];

export const LIMIT_SECTIONS: SettingsSectionDef[] = [
  {
    id: "ad-limits",
    title: "Ad spend limits",
    description: "Hard caps. Studio refuses to create or raise any budget above these, whatever Claude suggests.",
    settingsKey: "adLimits",
    fields: [
      { name: "currency", label: "Currency", type: "text" },
      { name: "maxDailyBudget", label: "Maximum daily budget per campaign", type: "number" },
      { name: "maxCampaignBudget", label: "Maximum total budget per campaign", type: "number" },
      { name: "alertAtPercent", label: "Alert when spend reaches (% of total)", type: "number" },
      { name: "isAutoOptimiseEnabled", label: "Let Studio apply optimisations without asking", type: "checkbox" },
    ],
  },
  {
    id: "whatsapp-limits",
    title: "WhatsApp sending",
    description: "Delay between messages, picked at random in this range.",
    settingsKey: "whatsappLimits",
    fields: [
      { name: "minDelaySec", label: "Minimum delay (seconds)", type: "number" },
      { name: "maxDelaySec", label: "Maximum delay (seconds)", type: "number" },
      { name: "defaultCountryCode", label: "Country code for numbers without one", type: "text", placeholder: "91" },
    ],
  },
];

export const ALL_SETTINGS_SECTIONS = [...BRAND_SECTIONS, ...CONNECTION_SECTIONS, ...LIMIT_SECTIONS];
