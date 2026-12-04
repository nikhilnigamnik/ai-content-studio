import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import { AD_PLATFORMS } from "@/config/ads";
import type { AdPlan } from "@/features/ads/schema";
import type { AdRecommendation, AdRemoteIds, AdStats } from "@/features/ads/types";
import type { ImageVersion } from "@/features/images/types";
import type { ContentInsight } from "@/features/insights/schema";
import type { PostStats } from "@/features/publishing/types";
import type { TemplateComponent } from "@/features/whatsapp/types";

import { edits } from "./db-schema";

const createdAt = integer("created_at", { mode: "timestamp_ms" })
  .notNull()
  .default(sql`(unixepoch('subsec') * 1000)`);
const updatedAt = integer("updated_at", { mode: "timestamp_ms" })
  .notNull()
  .default(sql`(unixepoch('subsec') * 1000)`);
const optionalTime = (name: string) => integer(name, { mode: "timestamp_ms" });

export const images = sqliteTable("images", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  versions: text("versions", { mode: "json" }).$type<ImageVersion[]>().notNull(),
  status: text("status", { enum: ["ready", "processing", "failed"] }).notNull().default("ready"),
  error: text("error"),
  insights: text("insights", { mode: "json" }).$type<ContentInsight>(),
  isAnalysing: integer("is_analysing", { mode: "boolean" }).notNull().default(false),
  insightsError: text("insights_error"),
  createdAt,
  updatedAt,
});

export const thumbnails = sqliteTable("thumbnails", {
  id: text("id").primaryKey(),
  editId: text("edit_id")
    .notNull()
    .references(() => edits.id, { onDelete: "cascade" }),
  path: text("path").notNull(),
  framePath: text("frame_path").notNull(),
  headline: text("headline").notNull(),
  frameSec: real("frame_sec").notNull(),
  isEnhanced: integer("is_enhanced", { mode: "boolean" }).notNull().default(false),
  createdAt,
});

export const posts = sqliteTable(
  "posts",
  {
    id: text("id").primaryKey(),
    platform: text("platform", { enum: ["youtube", "instagram", "linkedin", "threads"] }).notNull(),
    status: text("status", { enum: ["draft", "scheduled", "publishing", "published", "failed"] })
      .notNull()
      .default("draft"),
    editId: text("edit_id").references(() => edits.id, { onDelete: "set null" }),
    imageId: text("image_id").references(() => images.id, { onDelete: "set null" }),
    thumbnailId: text("thumbnail_id").references(() => thumbnails.id, { onDelete: "set null" }),
    title: text("title"),
    body: text("body").notNull().default(""),
    hashtags: text("hashtags", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    scheduledAt: optionalTime("scheduled_at"),
    publishedAt: optionalTime("published_at"),
    remoteId: text("remote_id"),
    remoteUrl: text("remote_url"),
    error: text("error"),
    stats: text("stats", { mode: "json" }).$type<PostStats>(),
    statsUpdatedAt: optionalTime("stats_updated_at"),
    createdAt,
    updatedAt,
  },
  (table) => [index("posts_status_scheduled_idx").on(table.status, table.scheduledAt)],
);

export const adCampaigns = sqliteTable("ad_campaigns", {
  id: text("id").primaryKey(),
  platform: text("platform", { enum: AD_PLATFORMS }).notNull(),
  name: text("name").notNull(),
  brief: text("brief").notNull(),
  status: text("status", {
    enum: ["planning", "draft", "creating", "paused", "active", "completed", "failed"],
  })
    .notNull()
    .default("planning"),
  currency: text("currency").notNull(),
  totalBudget: real("total_budget").notNull(),
  dailyBudget: real("daily_budget"),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  landingUrl: text("landing_url").notNull(),
  editId: text("edit_id").references(() => edits.id, { onDelete: "set null" }),
  imageId: text("image_id").references(() => images.id, { onDelete: "set null" }),
  plan: text("plan", { mode: "json" }).$type<AdPlan>(),
  remoteIds: text("remote_ids", { mode: "json" }).$type<AdRemoteIds>(),
  stats: text("stats", { mode: "json" }).$type<AdStats>(),
  statsUpdatedAt: optionalTime("stats_updated_at"),
  recommendations: text("recommendations", { mode: "json" }).$type<AdRecommendation[]>().notNull().default(sql`'[]'`),
  alertSentAt: optionalTime("alert_sent_at"),
  report: text("report"),
  error: text("error"),
  createdAt,
  updatedAt,
});

export const waContacts = sqliteTable(
  "wa_contacts",
  {
    id: text("id").primaryKey(),
    // Digits only, with country code, as WhatsApp expects
    phone: text("phone").notNull(),
    name: text("name"),
    tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    attributes: text("attributes", { mode: "json" }).$type<Record<string, string>>().notNull().default(sql`'{}'`),
    isOptedIn: integer("is_opted_in", { mode: "boolean" }).notNull().default(false),
    optInSource: text("opt_in_source"),
    optedOutAt: optionalTime("opted_out_at"),
    lastReplyAt: optionalTime("last_reply_at"),
    createdAt,
    updatedAt,
  },
  (table) => [uniqueIndex("wa_contacts_phone_idx").on(table.phone)],
);

export const waTemplates = sqliteTable("wa_templates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  language: text("language").notNull(),
  category: text("category").notNull(),
  status: text("status").notNull(),
  components: text("components", { mode: "json" }).$type<TemplateComponent[]>().notNull(),
  syncedAt: createdAt,
});

export const waCampaigns = sqliteTable("wa_campaigns", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  templateId: text("template_id")
    .notNull()
    .references(() => waTemplates.id),
  // Each body variable is filled from a contact field ("name", "phone" or an attribute) or fixed text
  parameters: text("parameters", { mode: "json" }).$type<string[]>().notNull(),
  headerImageId: text("header_image_id").references(() => images.id, { onDelete: "set null" }),
  segmentTags: text("segment_tags", { mode: "json" }).$type<string[]>().notNull(),
  phoneNumberIds: text("phone_number_ids", { mode: "json" }).$type<string[]>().notNull(),
  status: text("status", { enum: ["draft", "scheduled", "sending", "paused", "done", "failed"] })
    .notNull()
    .default("draft"),
  scheduledAt: optionalTime("scheduled_at"),
  error: text("error"),
  createdAt,
  updatedAt,
});

export const waMessages = sqliteTable(
  "wa_messages",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id")
      .notNull()
      .references(() => waCampaigns.id, { onDelete: "cascade" }),
    contactId: text("contact_id")
      .notNull()
      .references(() => waContacts.id, { onDelete: "cascade" }),
    phoneNumberId: text("phone_number_id"),
    wamid: text("wamid"),
    status: text("status", { enum: ["queued", "sent", "delivered", "read", "failed", "skipped"] })
      .notNull()
      .default("queued"),
    error: text("error"),
    sentAt: optionalTime("sent_at"),
    deliveredAt: optionalTime("delivered_at"),
    readAt: optionalTime("read_at"),
    repliedAt: optionalTime("replied_at"),
    replyText: text("reply_text"),
    createdAt,
  },
  (table) => [
    uniqueIndex("wa_messages_wamid_idx").on(table.wamid),
    index("wa_messages_campaign_status_idx").on(table.campaignId, table.status),
  ],
);

// One row per paid call (Claude, FLUX), with its estimated cost at the prices of the day it ran
export const usageEvents = sqliteTable(
  "usage_events",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: ["claude", "image"] }).notNull(),
    feature: text("feature").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    cacheReadTokens: integer("cache_read_tokens").notNull().default(0),
    cacheWriteTokens: integer("cache_write_tokens").notNull().default(0),
    megapixels: real("megapixels").notNull().default(0),
    costUsd: real("cost_usd").notNull(),
    createdAt,
  },
  (table) => [index("usage_events_created_idx").on(table.createdAt)],
);

export type Post = typeof posts.$inferSelect;
export type Thumbnail = typeof thumbnails.$inferSelect;
export type ImageRow = typeof images.$inferSelect;
export type AdCampaign = typeof adCampaigns.$inferSelect;
export type WaContact = typeof waContacts.$inferSelect;
export type WaTemplate = typeof waTemplates.$inferSelect;
export type WaCampaign = typeof waCampaigns.$inferSelect;
export type WaMessage = typeof waMessages.$inferSelect;
export type UsageEvent = typeof usageEvents.$inferSelect;
