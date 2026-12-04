import type { NextRequest } from "next/server";

import { SECRET_KEYS } from "@/config/settings-fields";
import { handleWhatsappWebhook, isValidSignature } from "@/features/whatsapp/webhook";
import { getSecret } from "@/lib/secrets";
import { createLogger } from "@/lib/logger";

const log = createLogger("whatsapp-webhook");

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const expected = await getSecret(SECRET_KEYS.whatsappVerifyToken);
  if (params.get("hub.mode") === "subscribe" && expected && params.get("hub.verify_token") === expected) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(request: Request) {
  const appSecret = await getSecret(SECRET_KEYS.metaAppSecret);
  const rawBody = await request.text();
  if (!appSecret || !isValidSignature(rawBody, request.headers.get("x-hub-signature-256"), appSecret)) {
    return new Response("Invalid signature", { status: 401 });
  }
  try {
    handleWhatsappWebhook(JSON.parse(rawBody));
  } catch (error) {
    // Still answer 200 so Meta does not retry a payload we cannot read for 7 days
    log.error("Could not process WhatsApp webhook", error);
  }
  return new Response("OK", { status: 200 });
}
