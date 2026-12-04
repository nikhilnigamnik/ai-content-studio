import fs from "node:fs";
import path from "node:path";

import { eq } from "drizzle-orm";
import { z } from "zod";

import { idSchema, metaGet, metaPostForm, metaPostJson, requireMetaId } from "@/features/connections/meta";
import { PlatformApiError } from "@/features/connections/service";
import { saveSettings } from "@/features/settings/service";
import { db } from "@/lib/db";
import { waTemplates } from "@/lib/db-schema-platform";

import type { WhatsappNumber } from "./types";

const templatesSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      language: z.string(),
      category: z.string(),
      status: z.string(),
      components: z.array(z.object({ type: z.string(), format: z.string().optional(), text: z.string().optional() })).default([]),
    }),
  ),
  paging: z.object({ cursors: z.object({ after: z.string().optional() }).optional(), next: z.string().optional() }).optional(),
});

const numbersSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      display_phone_number: z.string(),
      verified_name: z.string().optional(),
      quality_rating: z.string().optional(),
      whatsapp_business_manager_messaging_limit: z.string().optional(),
    }),
  ),
});

export async function syncWhatsappAccount(): Promise<void> {
  const wabaId = requireMetaId("wabaId", "WhatsApp Business account ID");
  const templates: z.infer<typeof templatesSchema>["data"] = [];
  let after: string | undefined;
  do {
    const page = await metaGet(
      "WhatsApp templates",
      `${wabaId}/message_templates`,
      { fields: "id,name,status,language,category,components", limit: 100, after },
      templatesSchema,
    );
    templates.push(...page.data);
    after = page.paging?.next ? page.paging.cursors?.after : undefined;
  } while (after);

  db.transaction((tx) => {
    for (const template of templates) {
      const values = { ...template, syncedAt: new Date() };
      tx.insert(waTemplates).values(values).onConflictDoUpdate({ target: waTemplates.id, set: values }).run();
    }
  });

  const { data } = await metaGet(
    "WhatsApp numbers",
    `${wabaId}/phone_numbers`,
    { fields: "id,display_phone_number,verified_name,quality_rating,whatsapp_business_manager_messaging_limit" },
    numbersSchema,
  );
  const numbers: WhatsappNumber[] = data.map((number) => ({
    id: number.id,
    displayPhoneNumber: number.display_phone_number,
    verifiedName: number.verified_name ?? null,
    qualityRating: number.quality_rating ?? null,
    messagingLimit: number.whatsapp_business_manager_messaging_limit ?? null,
  }));
  saveSettings("whatsappAccount", { numbers, syncedAt: new Date().toISOString() });
}

export function getTemplate(id: string) {
  const template = db.select().from(waTemplates).where(eq(waTemplates.id, id)).get();
  if (!template) throw new Error("Template not found. Sync templates again.");
  return template;
}

export function listTemplates() {
  return db.select().from(waTemplates).all();
}

// Positional {{1}} or named {{first_name}} variables in the template body
export function templateVariables(bodyText: string): string[] {
  return [...new Set([...bodyText.matchAll(/\{\{\s*([\w]+)\s*\}\}/g)].map((match) => match[1]))];
}

export async function uploadWhatsappMedia(phoneNumberId: string, filePath: string): Promise<string> {
  const form = new FormData();
  form.set("messaging_product", "whatsapp");
  form.set("type", "image/jpeg");
  form.set("file", await fs.openAsBlob(filePath, { type: "image/jpeg" }), path.basename(filePath));
  const { id } = await metaPostForm("WhatsApp media upload", `${phoneNumberId}/media`, form, idSchema);
  return id;
}

interface SendTemplateInput {
  phoneNumberId: string;
  to: string;
  templateName: string;
  language: string;
  bodyParameters: { name: string; value: string }[];
  isNamed: boolean;
  headerMediaId: string | null;
}

const sendSchema = z.object({ messages: z.array(z.object({ id: z.string() })) });

export async function sendTemplateMessage(input: SendTemplateInput): Promise<string> {
  const components: Record<string, unknown>[] = [];
  if (input.headerMediaId) components.push({ type: "header", parameters: [{ type: "image", image: { id: input.headerMediaId } }] });
  if (input.bodyParameters.length > 0) {
    components.push({
      type: "body",
      parameters: input.bodyParameters.map((parameter) => ({
        type: "text",
        text: parameter.value,
        ...(input.isNamed ? { parameter_name: parameter.name } : {}),
      })),
    });
  }
  const result = await metaPostJson(
    "WhatsApp send",
    `${input.phoneNumberId}/messages`,
    {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: input.to,
      type: "template",
      template: { name: input.templateName, language: { code: input.language }, components },
    },
    sendSchema,
  );
  const id = result.messages[0]?.id;
  if (!id) throw new Error("WhatsApp did not return a message ID");
  return id;
}

export function whatsappErrorCode(error: unknown): number | null {
  return error instanceof PlatformApiError ? error.code : null;
}
