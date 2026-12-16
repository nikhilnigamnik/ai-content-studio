"use server";

import { refresh } from "next/cache";

import { REMOTE_PASSWORD_MIN_LENGTH } from "@/config/security";
import { ALL_SETTINGS_SECTIONS, SECRET_KEYS } from "@/config/settings-fields";
import { recordAudit } from "@/features/audit/service";
import { deleteSecret, setSecret } from "@/lib/secrets";
import type { ActionResult } from "@/types/common";

import { SETTINGS_SCHEMAS } from "./schema";
import { getSettings, saveSettings } from "./service";
import { readFieldValues } from "./values";

export async function saveSettingsSectionAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const section = ALL_SETTINGS_SECTIONS.find((item) => item.id === formData.get("__section"));
  if (!section) return { success: false, error: "Unknown settings section" };

  const values = readFieldValues(section.fields, formData);
  const current = getSettings(section.settingsKey) as Record<string, unknown>;
  const next = section.path
    ? { ...current, [section.path]: { ...(current[section.path] as object), ...values } }
    : { ...current, ...values };

  const parsed = SETTINGS_SCHEMAS[section.settingsKey].safeParse(next);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };

  const password = String(formData.get("remotePassword") ?? "").trim();
  if (section.fields.some((field) => field.secretKey === SECRET_KEYS.remotePassword) && password && password.length < REMOTE_PASSWORD_MIN_LENGTH) {
    return { success: false, error: `Use at least ${REMOTE_PASSWORD_MIN_LENGTH} characters for the dashboard password` };
  }

  try {
    for (const field of section.fields) {
      const secret = String(formData.get(field.name) ?? "").trim();
      if (field.type === "secret" && field.secretKey && secret) await setSecret(field.secretKey, secret);
    }
    saveSettings(section.settingsKey, parsed.data as never);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Could not save" };
  }

  recordAudit("user", "settings.saved", section.id);
  refresh();
  return { success: true };
}

export async function removeSecretAction(secretKey: string): Promise<ActionResult> {
  const isKnown = ALL_SETTINGS_SECTIONS.some((section) => section.fields.some((field) => field.secretKey === secretKey));
  if (!isKnown) return { success: false, error: "Unknown credential" };
  await deleteSecret(secretKey);
  recordAudit("user", "credential.removed", secretKey);
  refresh();
  return { success: true };
}
