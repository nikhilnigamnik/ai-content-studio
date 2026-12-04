import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { settings } from "@/lib/db-schema";

import { SETTINGS_SCHEMAS, type SettingsKey, type SettingsValue } from "./schema";

export function getSettings<K extends SettingsKey>(key: K): SettingsValue<K> {
  const row = db.select().from(settings).where(eq(settings.key, key)).get();
  const parsed = SETTINGS_SCHEMAS[key].safeParse(row?.value ?? {});
  // A stored value from an older schema falls back to defaults rather than breaking the app
  return (parsed.success ? parsed.data : SETTINGS_SCHEMAS[key].parse({})) as SettingsValue<K>;
}

export function saveSettings<K extends SettingsKey>(key: K, value: SettingsValue<K>): void {
  const parsed = SETTINGS_SCHEMAS[key].parse(value);
  db.insert(settings)
    .values({ key, value: parsed, updatedAt: new Date() })
    .onConflictDoUpdate({ target: settings.key, set: { value: parsed, updatedAt: new Date() } })
    .run();
}

export function brandVoicePrompt(): string {
  const voice = getSettings("brandVoice");
  const lines = [
    voice.businessName && `Business: ${voice.businessName}`,
    voice.description && `What it does: ${voice.description}`,
    voice.audience && `Audience: ${voice.audience}`,
    voice.tone && `Tone of voice: ${voice.tone}`,
    `Language: ${voice.language}`,
    voice.keywords.length > 0 && `Keywords to work in naturally: ${voice.keywords.join(", ")}`,
    voice.avoid.length > 0 && `Never say or imply: ${voice.avoid.join(", ")}`,
    voice.defaultHashtags.length > 0 && `Always include hashtags: ${voice.defaultHashtags.join(" ")}`,
    voice.callToAction && `Preferred call to action: ${voice.callToAction}`,
    voice.website && `Website: ${voice.website}`,
  ];
  return lines.filter(Boolean).join("\n");
}
