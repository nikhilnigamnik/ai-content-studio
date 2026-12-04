import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

import type { PresetSettings } from "@/config/presets";
import type { AssetAnalysis, BeatGrid } from "@/features/analysis/types";
import type { ContentInsight, MusicIdResult } from "@/features/insights/schema";
import type { EditPlan } from "@/features/edit-plan/schema";

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsec') * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsec') * 1000)`),
};

export const mediaAssets = sqliteTable("media_assets", {
  id: text("id").primaryKey(),
  sourcePath: text("source_path").notNull().unique(),
  fileName: text("file_name").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  durationSec: real("duration_sec"),
  width: integer("width"),
  height: integer("height"),
  fps: real("fps"),
  hasAudio: integer("has_audio", { mode: "boolean" }).notNull().default(false),
  status: text("status", {
    enum: ["queued", "probing", "proxying", "analyzing", "ready", "failed"],
  })
    .notNull()
    .default("queued"),
  proxyPath: text("proxy_path"),
  audioPath: text("audio_path"),
  analysis: text("analysis", { mode: "json" }).$type<AssetAnalysis>(),
  insights: text("insights", { mode: "json" }).$type<ContentInsight>(),
  musicId: text("music_id", { mode: "json" }).$type<MusicIdResult>(),
  insightsError: text("insights_error"),
  error: text("error"),
  ...timestamps,
});

export const musicTracks = sqliteTable("music_tracks", {
  id: text("id").primaryKey(),
  path: text("path").notNull().unique(),
  title: text("title").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  durationSec: real("duration_sec"),
  beatGrid: text("beat_grid", { mode: "json" }).$type<BeatGrid>(),
  analysisError: text("analysis_error"),
  ...timestamps,
});

export const edits = sqliteTable("edits", {
  id: text("id").primaryKey(),
  assetId: text("asset_id")
    .notNull()
    .references(() => mediaAssets.id, { onDelete: "cascade" }),
  presetId: text("preset_id").notNull(),
  formatId: text("format_id").notNull(),
  musicTrackId: text("music_track_id").references(() => musicTracks.id, {
    onDelete: "set null",
  }),
  quality: text("quality", { enum: ["preview", "final"] }).notNull().default("preview"),
  instructions: text("instructions"),
  status: text("status", { enum: ["planning", "rendering", "done", "failed"] })
    .notNull()
    .default("planning"),
  plan: text("plan", { mode: "json" }).$type<EditPlan>(),
  outputPath: text("output_path"),
  error: text("error"),
  ...timestamps,
});

export const stylePresets = sqliteTable("style_presets", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  brief: text("brief").notNull(),
  settings: text("settings", { mode: "json" }).$type<PresetSettings>().notNull(),
  // Deleted presets are archived, not removed, so older edits can still re-render
  archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
  ...timestamps,
});

export const jobs = sqliteTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    type: text("type").notNull(),
    payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    status: text("status", { enum: ["queued", "running", "done", "failed"] })
      .notNull()
      .default("queued"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull(),
    runAfter: integer("run_after", { mode: "timestamp_ms" }).notNull(),
    lastError: text("last_error"),
    // 0 to 1 while running, for jobs that can measure it (proxy, render)
    progress: real("progress"),
    startedAt: integer("started_at", { mode: "timestamp_ms" }),
    finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
    ...timestamps,
  },
  (table) => [index("jobs_status_run_after_idx").on(table.status, table.runAfter)],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<unknown>().notNull(),
  updatedAt: timestamps.updatedAt,
});

// Every outbound action (posts, ad changes, messages, connections) is recorded here
export const auditLog = sqliteTable(
  "audit_log",
  {
    id: text("id").primaryKey(),
    actor: text("actor", { enum: ["user", "ai", "system"] }).notNull(),
    action: text("action").notNull(),
    target: text("target"),
    details: text("details", { mode: "json" }).$type<Record<string, unknown>>(),
    createdAt: timestamps.createdAt,
  },
  (table) => [index("audit_log_created_idx").on(table.createdAt)],
);

export type MediaAsset = typeof mediaAssets.$inferSelect;
export type MusicTrack = typeof musicTracks.$inferSelect;
export type Edit = typeof edits.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type AuditEntry = typeof auditLog.$inferSelect;
export type StylePresetRow = typeof stylePresets.$inferSelect;
