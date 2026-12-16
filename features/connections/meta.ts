import { z } from "zod";

import { META_GRAPH_BASE } from "@/config/platforms";
import { SECRET_KEYS } from "@/config/settings-fields";
import { PermanentJobError } from "@/features/jobs/errors";
import { getSettings, saveSettings } from "@/features/settings/service";
import type { Integrations } from "@/features/settings/schema";
import { requireSecret } from "@/lib/secrets";

import { apiFetch, setConnection } from "./service";

type MetaParams = Record<string, string | number | boolean | object | null | undefined>;

export async function getMetaToken(): Promise<string> {
  return requireSecret(SECRET_KEYS.metaSystemUserToken, "Meta system user token");
}

export function metaSettings(): Integrations["meta"] {
  return getSettings("integrations").meta;
}

export function requireMetaId(field: keyof Integrations["meta"], label: string): string {
  const value = metaSettings()[field];
  if (!value) throw new PermanentJobError(`Add the ${label} in Settings > Connections > Meta`);
  return value;
}

export function adAccountPath(): string {
  const id = requireMetaId("adAccountId", "ad account ID");
  return id.startsWith("act_") ? id : `act_${id}`;
}

function encodeParams(params: MetaParams): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    search.set(key, typeof value === "object" ? JSON.stringify(value) : String(value));
  }
  return search;
}

export async function metaGet<T>(label: string, path: string, params: MetaParams, schema: z.ZodType<T>): Promise<T> {
  const token = await getMetaToken();
  const response = await apiFetch(label, `${META_GRAPH_BASE}/${path}?${encodeParams(params)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return schema.parse(await response.json());
}

export async function metaPost<T>(label: string, path: string, params: MetaParams, schema: z.ZodType<T>): Promise<T> {
  const token = await getMetaToken();
  const response = await apiFetch(label, `${META_GRAPH_BASE}/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: encodeParams(params),
  });
  return schema.parse(await response.json());
}

export async function metaPostJson<T>(label: string, path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
  const token = await getMetaToken();
  const response = await apiFetch(label, `${META_GRAPH_BASE}/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return schema.parse(await response.json());
}

export async function metaPostForm<T>(label: string, path: string, form: FormData, schema: z.ZodType<T>): Promise<T> {
  const token = await getMetaToken();
  const response = await apiFetch(label, `${META_GRAPH_BASE}/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  return schema.parse(await response.json());
}

export const idSchema = z.object({ id: z.string() });
export const successSchema = z.object({ success: z.boolean() });

const pageSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  instagram_business_account: z.object({ id: z.string() }).optional(),
});

export async function checkMetaConnection(): Promise<string> {
  const meta = metaSettings();
  const parts: string[] = [];
  let instagramUserId = meta.instagramUserId;

  if (meta.pageId) {
    const page = await metaGet("Facebook Page lookup", meta.pageId, { fields: "name,instagram_business_account" }, pageSchema);
    parts.push(`Page ${page.name ?? page.id}`);
    instagramUserId ||= page.instagram_business_account?.id ?? "";
  } else {
    await metaGet("Meta token check", "me", { fields: "id,name" }, z.object({ id: z.string() }));
  }
  if (instagramUserId) {
    const ig = await metaGet("Instagram account lookup", instagramUserId, { fields: "username" }, z.object({ username: z.string().optional() }));
    parts.push(`Instagram @${ig.username ?? instagramUserId}`);
  }
  if (meta.adAccountId) {
    const account = await metaGet("Ad account lookup", adAccountPath(), { fields: "name,currency" }, z.object({ name: z.string().optional(), currency: z.string().optional() }));
    parts.push(`Ads ${account.name ?? meta.adAccountId}${account.currency ? ` (${account.currency})` : ""}`);
  }
  if (meta.wabaId) {
    const waba = await metaGet("WhatsApp account lookup", meta.wabaId, { fields: "name" }, z.object({ name: z.string().optional() }));
    parts.push(`WhatsApp ${waba.name ?? meta.wabaId}`);
  }

  if (instagramUserId !== meta.instagramUserId) {
    const integrations = getSettings("integrations");
    saveSettings("integrations", { ...integrations, meta: { ...integrations.meta, instagramUserId } });
  }
  const account = parts.length > 0 ? parts.join(", ") : "Meta token is valid";
  setConnection("meta", { account, expiresAt: null, externalId: meta.pageId || null });
  return account;
}
