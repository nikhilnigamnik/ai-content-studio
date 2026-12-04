import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

import { and, asc, count, desc, eq, isNotNull, type SQL } from "drizzle-orm";

import { WHATSAPP_ATTRIBUTE_PREFIX, WHATSAPP_BATCH_SIZE, WHATSAPP_CONTACT_FIELDS, WHATSAPP_ERRORS, WHATSAPP_THROTTLE_BACKOFF_MS } from "@/config/whatsapp";
import { recordAudit } from "@/features/audit/service";
import { currentVersion, getImage } from "@/features/images/service";
import { PermanentJobError } from "@/features/jobs/errors";
import { enqueueJob } from "@/features/jobs/service";
import { getSettings } from "@/features/settings/service";
import { db } from "@/lib/db";
import { waCampaigns, waContacts, waMessages, type WaCampaign, type WaContact } from "@/lib/db-schema-platform";
import { createLogger } from "@/lib/logger";

import { getTemplate, sendTemplateMessage, templateVariables, uploadWhatsappMedia, whatsappErrorCode } from "./cloud-api";
import { contactsForSegment } from "./contacts";
import { nextResetAt, numberCapacity, pickNumber } from "./limits";
import { jpegCopyForFile } from "./media";

const log = createLogger("whatsapp");

export interface CampaignInput {
  name: string;
  templateId: string;
  parameters: string[];
  segmentTags: string[];
  phoneNumberIds: string[];
  headerImageId: string | null;
}

export function getWaCampaign(id: string): WaCampaign {
  const campaign = db.select().from(waCampaigns).where(eq(waCampaigns.id, id)).get();
  if (!campaign) throw new Error(`Campaign ${id} not found`);
  return campaign;
}

export function listWaCampaigns(): WaCampaign[] {
  return db.select().from(waCampaigns).orderBy(desc(waCampaigns.createdAt)).all();
}

export function updateWaCampaign(id: string, values: Partial<Omit<WaCampaign, "id" | "createdAt">>): void {
  db.update(waCampaigns).set({ ...values, updatedAt: new Date() }).where(eq(waCampaigns.id, id)).run();
}

function countMessages(where: SQL | undefined): number {
  return db.select({ total: count() }).from(waMessages).where(where).get()?.total ?? 0;
}

export function campaignCounts(campaignId: string): Record<string, number> {
  const rows = db.select({ status: waMessages.status, total: count() }).from(waMessages).where(eq(waMessages.campaignId, campaignId)).groupBy(waMessages.status).all();
  const counts: Record<string, number> = { queued: 0, sent: 0, delivered: 0, read: 0, failed: 0, skipped: 0, replied: 0 };
  for (const row of rows) counts[row.status] = row.total;
  counts.replied = countMessages(and(eq(waMessages.campaignId, campaignId), isNotNull(waMessages.repliedAt)));
  return counts;
}

export function listCampaignMessages(campaignId: string) {
  return db
    .select({ message: waMessages, contact: waContacts })
    .from(waMessages)
    .innerJoin(waContacts, eq(waMessages.contactId, waContacts.id))
    .where(eq(waMessages.campaignId, campaignId))
    .orderBy(asc(waContacts.name))
    .all();
}

export function createWaCampaign(input: CampaignInput): string {
  const template = getTemplate(input.templateId);
  if (template.status !== "APPROVED") throw new Error("Only approved templates can be sent");
  const body = template.components.find((component) => component.type === "BODY")?.text ?? "";
  const variables = templateVariables(body);
  if (input.parameters.length !== variables.length) throw new Error(`This template has ${variables.length} variable(s); fill each one`);
  const needsImage = template.components.some((component) => component.type === "HEADER" && component.format === "IMAGE");
  if (needsImage && !input.headerImageId) throw new Error("This template has an image header; choose an image");
  if (input.phoneNumberIds.length === 0) throw new Error("Choose at least one sending number");

  const contacts = contactsForSegment(input.segmentTags);
  if (contacts.length === 0) throw new Error("No opted-in contacts match these segments");
  const id = randomUUID();
  db.transaction((tx) => {
    tx.insert(waCampaigns).values({ id, ...input }).run();
    for (const contact of contacts) tx.insert(waMessages).values({ id: randomUUID(), campaignId: id, contactId: contact.id }).run();
  });
  recordAudit("user", "whatsapp.campaign_created", id, { recipients: contacts.length, template: template.name });
  return id;
}

export function startWaCampaign(campaignId: string, scheduledAt: Date | null): void {
  const campaign = getWaCampaign(campaignId);
  if (!["draft", "paused", "scheduled"].includes(campaign.status)) throw new Error("This campaign cannot be started now");
  const runAt = scheduledAt ?? new Date();
  updateWaCampaign(campaignId, { status: scheduledAt ? "scheduled" : "sending", scheduledAt: runAt, error: null });
  enqueueJob("waSend", { campaignId }, { runAfter: runAt, maxAttempts: 1 });
  recordAudit("user", scheduledAt ? "whatsapp.campaign_scheduled" : "whatsapp.campaign_started", campaignId, { at: runAt.toISOString() });
}

export function pauseWaCampaign(campaignId: string): void {
  updateWaCampaign(campaignId, { status: "paused" });
  recordAudit("user", "whatsapp.campaign_paused", campaignId);
}

export function resolveParameter(source: string, contact: WaContact): string {
  if (source === WHATSAPP_CONTACT_FIELDS.name) return contact.name?.split(" ")[0] || "there";
  if (source === WHATSAPP_CONTACT_FIELDS.phone) return contact.phone;
  if (source.startsWith(WHATSAPP_ATTRIBUTE_PREFIX)) return contact.attributes[source.slice(WHATSAPP_ATTRIBUTE_PREFIX.length)] ?? "";
  return source;
}

function randomDelayMs(): number {
  const { minDelaySec, maxDelaySec } = getSettings("whatsappLimits");
  const low = Math.min(minDelaySec, maxDelaySec);
  const high = Math.max(minDelaySec, maxDelaySec);
  return Math.round((low + Math.random() * (high - low)) * 1000);
}

// Sends one batch, then queues the next so renders and other jobs are not blocked for the whole campaign
export async function handleWaSend(campaignId: string): Promise<void> {
  const campaign = getWaCampaign(campaignId);
  if (campaign.status === "scheduled") updateWaCampaign(campaignId, { status: "sending" });
  else if (campaign.status !== "sending") return;

  const template = getTemplate(campaign.templateId);
  const body = template.components.find((component) => component.type === "BODY")?.text ?? "";
  const variables = templateVariables(body);
  const isNamed = variables.some((name) => !/^\d+$/.test(name));
  const mediaIds = new Map<string, string>();
  const capacities = campaign.phoneNumberIds.map((id) => numberCapacity(id));

  const batch = db
    .select({ message: waMessages, contact: waContacts })
    .from(waMessages)
    .innerJoin(waContacts, eq(waMessages.contactId, waContacts.id))
    .where(and(eq(waMessages.campaignId, campaignId), eq(waMessages.status, "queued")))
    .limit(WHATSAPP_BATCH_SIZE)
    .all();

  for (const [index, { message, contact }] of batch.entries()) {
    if (getWaCampaign(campaignId).status !== "sending") return;
    if (!contact.isOptedIn || contact.optedOutAt) {
      db.update(waMessages).set({ status: "skipped", error: "Contact has not opted in" }).where(eq(waMessages.id, message.id)).run();
      continue;
    }
    const number = pickNumber(capacities, index);
    if (!number) {
      const resumeAt = nextResetAt(capacities);
      log.warn(`Every number reached its daily WhatsApp limit, resuming at ${resumeAt.toISOString()}`);
      recordAudit("system", "whatsapp.daily_limit", campaignId, { resumeAt: resumeAt.toISOString() });
      enqueueJob("waSend", { campaignId }, { runAfter: resumeAt, maxAttempts: 1 });
      return;
    }
    if (number.remaining !== null) number.remaining -= 1;
    const phoneNumberId = number.phoneNumberId;
    try {
      let headerMediaId: string | null = null;
      if (campaign.headerImageId) {
        headerMediaId = mediaIds.get(phoneNumberId) ?? null;
        if (!headerMediaId) {
          headerMediaId = await uploadWhatsappMedia(phoneNumberId, await jpegCopyForFile(currentVersion(getImage(campaign.headerImageId)).path, campaignId));
          mediaIds.set(phoneNumberId, headerMediaId);
        }
      }
      const wamid = await sendTemplateMessage({
        phoneNumberId,
        to: contact.phone,
        templateName: template.name,
        language: template.language,
        bodyParameters: variables.map((name, position) => ({ name, value: resolveParameter(campaign.parameters[position] ?? "", contact) })),
        isNamed,
        headerMediaId,
      });
      db.update(waMessages).set({ status: "sent", wamid, phoneNumberId, sentAt: new Date(), error: null }).where(eq(waMessages.id, message.id)).run();
    } catch (error) {
      const code = whatsappErrorCode(error);
      const text = error instanceof Error ? error.message : String(error);
      if (code === 130429 || code === 80007) {
        log.warn("WhatsApp throttled the campaign, backing off");
        enqueueJob("waSend", { campaignId }, { runAfter: new Date(Date.now() + WHATSAPP_THROTTLE_BACKOFF_MS), maxAttempts: 1 });
        return;
      }
      if (code === 190) {
        updateWaCampaign(campaignId, { status: "failed", error: WHATSAPP_ERRORS[190] });
        throw new PermanentJobError(WHATSAPP_ERRORS[190]);
      }
      db.update(waMessages)
        .set({ status: "failed", phoneNumberId, error: code && WHATSAPP_ERRORS[code] ? `${WHATSAPP_ERRORS[code]} (${code})` : text })
        .where(eq(waMessages.id, message.id))
        .run();
    }
    if (index < batch.length - 1) await sleep(randomDelayMs());
  }

  const remaining = countMessages(and(eq(waMessages.campaignId, campaignId), eq(waMessages.status, "queued")));
  if (remaining > 0) {
    enqueueJob("waSend", { campaignId }, { runAfter: new Date(Date.now() + randomDelayMs()), maxAttempts: 1 });
    return;
  }
  updateWaCampaign(campaignId, { status: "done" });
  recordAudit("system", "whatsapp.campaign_finished", campaignId, campaignCounts(campaignId));
}
