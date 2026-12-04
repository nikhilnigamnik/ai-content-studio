"use server";

import { refresh } from "next/cache";
import { format } from "date-fns";
import { z } from "zod";

import { enqueueJob } from "@/features/jobs/service";
import { getSettings } from "@/features/settings/service";
import { toResult } from "@/lib/action-result";
import type { ActionResult } from "@/types/common";

import { createWaCampaign, pauseWaCampaign, startWaCampaign } from "./campaigns";
import { deleteContact, importContacts, parseContactsCsv, setOptIn } from "./contacts";

const idSchema = z.string().min(1);
const MAX_CSV_BYTES = 5 * 1024 * 1024;

export async function importContactsAction(_previous: ActionResult<string>, formData: FormData): Promise<ActionResult<string>> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { success: false, error: "Choose a CSV file" };
  if (file.size > MAX_CSV_BYTES) return { success: false, error: "The CSV is larger than 5 MB" };
  const hasConsent = formData.get("consent") === "on";
  const result = await toResult(async () => {
    const { rows, skipped } = parseContactsCsv(await file.text(), getSettings("whatsappLimits").defaultCountryCode);
    const { added, updated } = importContacts(rows, hasConsent, `CSV ${file.name} on ${format(new Date(), "d MMM yyyy")}`);
    return `Added ${added}, updated ${updated}${skipped > 0 ? `, skipped ${skipped} rows without a valid number` : ""}.`;
  });
  refresh();
  return result;
}

export async function setOptInAction(contactId: string, isOptedIn: boolean): Promise<ActionResult> {
  const result = await toResult(() => setOptIn(idSchema.parse(contactId), z.boolean().parse(isOptedIn)));
  refresh();
  return { success: result.success, error: result.error };
}

export async function deleteContactAction(contactId: string): Promise<ActionResult> {
  const result = await toResult(() => deleteContact(idSchema.parse(contactId)));
  refresh();
  return { success: result.success, error: result.error };
}

export async function syncAccountAction(): Promise<ActionResult> {
  enqueueJob("waSync", {});
  return { success: true };
}

const campaignSchema = z.object({
  name: z.string().trim().min(1, "Name the campaign"),
  templateId: z.string().min(1, "Choose a template"),
  parameters: z.array(z.string()),
  segmentTags: z.array(z.string()),
  phoneNumberIds: z.array(z.string()).min(1, "Choose at least one sending number"),
  headerImageId: z.string().nullable(),
});

export async function createCampaignAction(input: z.input<typeof campaignSchema>): Promise<ActionResult<string>> {
  const parsed = campaignSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  return toResult(() => createWaCampaign(parsed.data));
}

export async function startCampaignAction(campaignId: string, scheduledAt: string | null): Promise<ActionResult> {
  const at = scheduledAt ? new Date(scheduledAt) : null;
  if (at && (Number.isNaN(at.getTime()) || at.getTime() < Date.now() - 60_000)) return { success: false, error: "Pick a time in the future" };
  const result = await toResult(() => startWaCampaign(idSchema.parse(campaignId), at));
  refresh();
  return { success: result.success, error: result.error };
}

export async function pauseCampaignAction(campaignId: string): Promise<ActionResult> {
  const result = await toResult(() => pauseWaCampaign(idSchema.parse(campaignId)));
  refresh();
  return { success: result.success, error: result.error };
}
