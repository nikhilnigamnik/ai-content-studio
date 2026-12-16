import fs from "node:fs/promises";

import { z } from "zod";

import { FLUX_INPUT_MAX_SIDE } from "@/config/images";
import { CLOUDFLARE_API_BASE } from "@/config/integrations";
import { SECRET_KEYS } from "@/config/settings-fields";
import { apiFetch, setConnection } from "@/features/connections/service";
import { PermanentJobError } from "@/features/jobs/errors";
import { getSettings } from "@/features/settings/service";
import { megapixels } from "@/features/usage/cost";
import { recordImageUsage } from "@/features/usage/service";
import { requireSecret } from "@/lib/secrets";

interface Credentials {
  accountId: string;
  token: string;
}

async function credentials(): Promise<Credentials> {
  const accountId = getSettings("integrations").cloudflare.accountId;
  if (!accountId) throw new PermanentJobError("Add the Cloudflare account ID in Settings > Connections");
  return { accountId, token: await requireSecret(SECRET_KEYS.cloudflareApiToken, "Cloudflare API token") };
}

const verifySchema = z.object({ result: z.object({ status: z.string() }) });

export async function checkCloudflareConnection(): Promise<string> {
  const { accountId, token } = await credentials();
  const response = await apiFetch("Cloudflare token check", `${CLOUDFLARE_API_BASE}/accounts/${accountId}/tokens/verify`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const status = verifySchema.parse(await response.json()).result.status;
  if (status !== "active") throw new Error(`The Cloudflare token is ${status}`);
  const account = `Cloudflare account ${accountId.slice(0, 6)}...`;
  setConnection("cloudflare", { account, expiresAt: null, externalId: accountId });
  return account;
}

export interface FluxRequest {
  // Shown on the usage page, such as "image edit"
  feature: string;
  model: string;
  prompt: string;
  width: number;
  height: number;
  // Each input must be under 512x512; the prompt refers to them as "image 0", "image 1"...
  inputImages: string[];
}

const fluxSchema = z.object({ result: z.object({ image: z.string() }) });

export async function runFlux({ feature, model, prompt, width, height, inputImages }: FluxRequest): Promise<Buffer> {
  const { accountId, token } = await credentials();
  const form = new FormData();
  form.set("prompt", prompt);
  form.set("width", String(width));
  form.set("height", String(height));
  for (const [index, imagePath] of inputImages.entries()) {
    const bytes = await fs.readFile(imagePath);
    form.set(`input_image_${index}`, new Blob([new Uint8Array(bytes)], { type: "image/png" }), `input-${index}.png`);
  }
  const response = await apiFetch("Workers AI image generation", `${CLOUDFLARE_API_BASE}/accounts/${accountId}/ai/run/${model}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const image = Buffer.from(fluxSchema.parse(await response.json()).result.image, "base64");
  // Inputs are scaled under FLUX_INPUT_MAX_SIDE, so this is an upper estimate of input size
  recordImageUsage(feature, model, megapixels(width, height), inputImages.length * megapixels(FLUX_INPUT_MAX_SIDE, FLUX_INPUT_MAX_SIDE));
  return image;
}
