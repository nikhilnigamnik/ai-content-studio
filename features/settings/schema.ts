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
  defaultCountryCode: z.string().trim().regex(/^\d{1,3}$/, "Digits only, like 91").default("91"),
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

export const performanceReportSchema = z.object({
  headline: z.string().default(""),
  whatWorked: z.array(z.string()).default([]),
  whatDidNot: z.array(z.string()).default([]),
  nextSteps: z.array(z.string()).default([]),
  bestTimes: z.string().default(""),
  createdAt: z.string().default(""),
});

export const whatsappAccountSchema = z.object({
  numbers: z
    .array(
      z.object({
        id: z.string(),
        displayPhoneNumber: z.string(),
        verifiedName: z.string().nullable(),
        qualityRating: z.string().nullable(),
        messagingLimit: z.string().nullable(),
      }),
    )
    .default([]),
  syncedAt: z.string().nullable().default(null),
});

export const schedulerSchema = z.record(z.string(), z.string()).default({});

export const queueSchema = z.object({ isPaused: z.boolean().default(false) }).default({ isPaused: false });

export const SETTINGS_SCHEMAS = {
  connections: connectionsSchema,
  brandVoice: brandVoiceSchema,
  brandKit: brandKitSchema,
  integrations: integrationsSchema,
  adLimits: adLimitsSchema,
  whatsappLimits: whatsappLimitsSchema,
  performanceReport: performanceReportSchema,
  whatsappAccount: whatsappAccountSchema,
  scheduler: schedulerSchema,
  queue: queueSchema,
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
