import { z } from "zod";

const list = z.array(z.string().trim().min(1)).default([]);
const optionalText = z.string().trim().default("");
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #ff3366");

export const brandVoiceSchema = z.object({
  businessName: optionalText,
  description: optionalText,
  audience: optionalText,
  tone: optionalText,
  language: z.string().trim().default("English"),
  keywords: list,
  avoid: list,
  defaultHashtags: list,
  callToAction: optionalText,
  website: optionalText,
});

export const brandKitSchema = z.object({
  primaryColor: hexColor.default("#ff3366"),
  secondaryColor: hexColor.default("#111111"),
  textColor: hexColor.default("#ffffff"),
  fontFamily: z.string().trim().default("Helvetica Neue"),
  logoPath: z.string().trim().nullable().default(null),
});

export const integrationsSchema = z.object({
  publicBaseUrl: z.string().trim().default(""),
  google: z
    .object({ clientId: optionalText, adsCustomerId: optionalText, adsLoginCustomerId: optionalText })
    .default({ clientId: "", adsCustomerId: "", adsLoginCustomerId: "" }),
  linkedin: z
    .object({ clientId: optionalText, postAs: z.enum(["member", "organization"]).default("member"), organizationUrn: optionalText })
    .default({ clientId: "", postAs: "member", organizationUrn: "" }),
  meta: z
    .object({ pageId: optionalText, instagramUserId: optionalText, adAccountId: optionalText, wabaId: optionalText })
    .default({ pageId: "", instagramUserId: "", adAccountId: "", wabaId: "" }),
  threads: z.object({ userId: optionalText }).default({ userId: "" }),
  cloudflare: z.object({ accountId: optionalText }).default({ accountId: "" }),
});

export const adLimitsSchema = z.object({
  currency: z.string().trim().length(3).default("INR"),
  maxDailyBudget: z.coerce.number().min(0).default(1000),
  maxCampaignBudget: z.coerce.number().min(0).default(10000),
  alertAtPercent: z.coerce.number().min(10).max(100).default(80),
  isAutoOptimiseEnabled: z.boolean().default(false),
});

export const whatsappLimitsSchema = z.object({
  minDelaySec: z.coerce.number().min(0.5).max(60).default(1.5),
  maxDelaySec: z.coerce.number().min(0.5).max(120).default(2),
});

const connectionStatus = z.object({
  account: z.string(),
  connectedAt: z.string(),
  expiresAt: z.string().nullable().default(null),
  externalId: z.string().nullable().default(null),
});

export const connectionsSchema = z.object({
  google: connectionStatus.nullable().default(null),
  linkedin: connectionStatus.nullable().default(null),
  meta: connectionStatus.nullable().default(null),
  threads: connectionStatus.nullable().default(null),
  cloudflare: connectionStatus.nullable().default(null),
});

export const SETTINGS_SCHEMAS = {
  connections: connectionsSchema,
  brandVoice: brandVoiceSchema,
  brandKit: brandKitSchema,
  integrations: integrationsSchema,
  adLimits: adLimitsSchema,
  whatsappLimits: whatsappLimitsSchema,
};

export type SettingsKey = keyof typeof SETTINGS_SCHEMAS;
export type SettingsValue<K extends SettingsKey> = z.infer<(typeof SETTINGS_SCHEMAS)[K]>;
export type BrandVoice = SettingsValue<"brandVoice">;
export type BrandKit = SettingsValue<"brandKit">;
export type Integrations = SettingsValue<"integrations">;
export type AdLimits = SettingsValue<"adLimits">;
export type WhatsappLimits = SettingsValue<"whatsappLimits">;
export type Connections = SettingsValue<"connections">;
export type ConnectionStatus = z.infer<typeof connectionStatus>;
