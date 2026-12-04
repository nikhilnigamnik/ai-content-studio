import { createHmac, timingSafeEqual } from "node:crypto";

import { desc, eq } from "drizzle-orm";
import { z } from "zod";

import { WHATSAPP_ERRORS, WHATSAPP_OPT_OUT_WORDS } from "@/config/whatsapp";
import { db } from "@/lib/db";
import { waContacts, waMessages, type WaMessage } from "@/lib/db-schema-platform";

import { getContactByPhone, optOutByPhone } from "./contacts";

export function isValidSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex"));
  const given = Buffer.from(header.slice("sha256=".length));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

const payloadSchema = z.object({
  entry: z
    .array(
      z.object({
        changes: z
          .array(
            z.object({
              field: z.string(),
              value: z.object({
                statuses: z
                  .array(
                    z.object({
                      id: z.string(),
                      status: z.string(),
                      timestamp: z.string(),
                      errors: z.array(z.object({ code: z.number(), title: z.string().optional(), message: z.string().optional() })).optional(),
                    }),
                  )
                  .optional(),
                messages: z
                  .array(
                    z.object({
                      from: z.string(),
                      id: z.string(),
                      timestamp: z.string(),
                      type: z.string(),
                      text: z.object({ body: z.string() }).optional(),
                      button: z.object({ text: z.string() }).optional(),
                    }),
                  )
                  .optional(),
              }),
            }),
          )
          .default([]),
      }),
    )
    .default([]),
});

const STATUS_RANK: Record<string, number> = { queued: 0, sent: 1, delivered: 2, read: 3, failed: 4 };

function applyStatus(update: { id: string; status: string; timestamp: string; errors?: { code: number; title?: string; message?: string }[] }): void {
  const message = db.select().from(waMessages).where(eq(waMessages.wamid, update.id)).get();
  if (!message) return;
  const at = new Date(Number(update.timestamp) * 1000);
  const next = (update.status === "played" ? "read" : update.status) as WaMessage["status"];
  // Webhooks can arrive out of order and are retried, so only move forward
  if ((STATUS_RANK[next] ?? -1) <= (STATUS_RANK[message.status] ?? -1)) return;
  const error = update.errors?.[0];
  db.update(waMessages)
    .set({
      status: next,
      deliveredAt: next === "delivered" ? at : message.deliveredAt,
      readAt: next === "read" ? at : message.readAt,
      error: error ? (WHATSAPP_ERRORS[error.code] ?? error.message ?? error.title ?? `Error ${error.code}`) : message.error,
    })
    .where(eq(waMessages.id, message.id))
    .run();
}

function applyReply(inbound: { from: string; timestamp: string; text?: { body: string }; button?: { text: string } }): void {
  const contact = getContactByPhone(inbound.from);
  if (!contact) return;
  const text = inbound.text?.body ?? inbound.button?.text ?? "";
  const at = new Date(Number(inbound.timestamp) * 1000);
  db.update(waContacts).set({ lastReplyAt: at, updatedAt: new Date() }).where(eq(waContacts.id, contact.id)).run();

  const latest = db.select().from(waMessages).where(eq(waMessages.contactId, contact.id)).orderBy(desc(waMessages.createdAt)).limit(1).get();
  if (latest && !latest.repliedAt) {
    db.update(waMessages).set({ repliedAt: at, replyText: text.slice(0, 1000) }).where(eq(waMessages.id, latest.id)).run();
  }
  if (WHATSAPP_OPT_OUT_WORDS.includes(text.trim().toLowerCase())) optOutByPhone(inbound.from, `Replied "${text.trim()}"`);
}

export function handleWhatsappWebhook(body: unknown): void {
  const payload = payloadSchema.parse(body);
  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      if (change.field !== "messages") continue;
      change.value.statuses?.forEach(applyStatus);
      change.value.messages?.forEach(applyReply);
    }
  }
}
