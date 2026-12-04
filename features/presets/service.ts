import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";

import { asc, eq, isNull } from "drizzle-orm";

import { DATA_PATHS } from "@/config/paths";
import { BUILT_IN_PRESETS, CUSTOM_PRESET_ID_PREFIX, type StylePreset } from "@/config/presets";
import { db } from "@/lib/db";
import { stylePresets, type StylePresetRow } from "@/lib/db-schema";

import type { PresetDraft } from "./schema";

const LUT_EXTENSION = ".cube";

export interface PresetSummary extends StylePreset {
  isBuiltIn: boolean;
}

export function toStylePreset(row: StylePresetRow): StylePreset {
  return { id: row.id, label: row.label, brief: row.brief, ...row.settings };
}

export function isBuiltInPreset(id: string): boolean {
  return BUILT_IN_PRESETS.some((preset) => preset.id === id);
}

export function listPresets(): PresetSummary[] {
  const custom = db
    .select()
    .from(stylePresets)
    .where(isNull(stylePresets.archivedAt))
    .orderBy(asc(stylePresets.createdAt))
    .all();
  return [
    ...BUILT_IN_PRESETS.map((preset) => ({ ...preset, isBuiltIn: true })),
    ...custom.map((row) => ({ ...toStylePreset(row), isBuiltIn: false })),
  ];
}

// Includes archived presets, so edits made with a deleted preset still resolve
export function getPreset(id: string): StylePreset | undefined {
  const builtIn = BUILT_IN_PRESETS.find((preset) => preset.id === id);
  if (builtIn) return builtIn;
  const row = db.select().from(stylePresets).where(eq(stylePresets.id, id)).get();
  return row ? toStylePreset(row) : undefined;
}

export function getPresetLabels(): Map<string, string> {
  const rows = db.select({ id: stylePresets.id, label: stylePresets.label }).from(stylePresets).all();
  return new Map([...BUILT_IN_PRESETS, ...rows].map((preset) => [preset.id, preset.label]));
}

export function isActivePreset(id: string): boolean {
  if (isBuiltInPreset(id)) return true;
  const row = db.select({ archivedAt: stylePresets.archivedAt }).from(stylePresets).where(eq(stylePresets.id, id)).get();
  return row !== undefined && row.archivedAt === null;
}

function assertEditable(id: string): void {
  if (isBuiltInPreset(id)) throw new Error("Built-in presets can't be changed. Duplicate it instead.");
  if (!isActivePreset(id)) throw new Error("This preset no longer exists");
}

export function createPreset(draft: PresetDraft): string {
  const id = `${CUSTOM_PRESET_ID_PREFIX}${randomUUID()}`;
  db.insert(stylePresets).values({ id, ...draft }).run();
  return id;
}

export function updatePreset(id: string, draft: PresetDraft): void {
  assertEditable(id);
  db.update(stylePresets)
    .set({ ...draft, updatedAt: new Date() })
    .where(eq(stylePresets.id, id))
    .run();
}

export function archivePreset(id: string): void {
  assertEditable(id);
  const now = new Date();
  db.update(stylePresets).set({ archivedAt: now, updatedAt: now }).where(eq(stylePresets.id, id)).run();
}

export async function listLutFiles(): Promise<string[]> {
  const entries = await fs.readdir(DATA_PATHS.luts).catch(() => []);
  return entries.filter((name) => name.toLowerCase().endsWith(LUT_EXTENSION)).sort();
}
