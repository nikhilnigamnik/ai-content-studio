import { z } from "zod";

import { LINKEDIN_API_BASE, LINKEDIN_API_VERSION } from "@/config/platforms";
import { SECRET_KEYS } from "@/config/settings-fields";
import { PermanentJobError } from "@/features/jobs/errors";
import { getSettings } from "@/features/settings/service";
import { requireSecret } from "@/lib/secrets";

import { apiFetch, getConnection, setConnection } from "./service";

const userInfoSchema = z.object({ sub: z.string(), name: z.string().optional() });

export async function getLinkedInAccessToken(): Promise<string> {
  const connection = getConnection("linkedin");
  if (connection?.expiresAt && new Date(connection.expiresAt).getTime() < Date.now()) {
    throw new Error("The LinkedIn connection has expired. Connect LinkedIn again in Settings.");
  }
  return requireSecret(SECRET_KEYS.linkedinAccessToken, "LinkedIn connection");
}

export async function linkedInHeaders(): Promise<Record<string, string>> {
  return {
    Authorization: `Bearer ${await getLinkedInAccessToken()}`,
    "Linkedin-Version": LINKEDIN_API_VERSION,
    "X-Restli-Protocol-Version": "2.0.0",
  };
}

// Posts go out as the member, or as the company page when that is chosen in Settings
export function linkedInAuthor(): string {
  const settings = getSettings("integrations").linkedin;
  if (settings.postAs === "organization") {
    if (!settings.organizationUrn) throw new PermanentJobError("Add the LinkedIn company page URN in Settings");
    return settings.organizationUrn;
  }
  const memberUrn = getConnection("linkedin")?.externalId;
  if (!memberUrn) throw new PermanentJobError("Connect LinkedIn in Settings first");
  return memberUrn;
}

export async function checkLinkedInConnection(expiresInSec?: number): Promise<string> {
  const token = await getLinkedInAccessToken();
  const response = await apiFetch("LinkedIn profile lookup", `${LINKEDIN_API_BASE}/v2/userinfo`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const user = userInfoSchema.parse(await response.json());
  const account = `LinkedIn: ${user.name ?? user.sub}`;
  const previous = getConnection("linkedin");
  const expiresAt = expiresInSec ? new Date(Date.now() + expiresInSec * 1000).toISOString() : (previous?.expiresAt ?? null);
  setConnection("linkedin", { account, expiresAt, externalId: `urn:li:person:${user.sub}` });
  return account;
}
