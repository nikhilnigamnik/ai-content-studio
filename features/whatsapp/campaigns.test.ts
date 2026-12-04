import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { SECRET_KEYS } from "@/config/settings-fields";
import { fakeFetch, jsonBody } from "@/lib/testing/fake-fetch";
import { mockKeychain, createTempDataDir } from "@/lib/testing/temp-data";

createTempDataDir();
mockKeychain({ [SECRET_KEYS.metaSystemUserToken]: "meta-token" });

const { db } = await import("@/lib/db");
const { jobs } = await import("@/lib/db-schema");
const { waMessages, waTemplates } = await import("@/lib/db-schema-platform");
const { saveSettings } = await import("@/features/settings/service");
const { importContacts } = await import("./contacts");
const { createWaCampaign, getWaCampaign, handleWaSend, startWaCampaign } = await import("./campaigns");

saveSettings("whatsappLimits", { minDelaySec: 0.5, maxDelaySec: 0.5, defaultCountryCode: "91" });
db.insert(waTemplates)
  .values({
    id: "tpl-1",
    name: "launch_invite",
    language: "en",
    category: "MARKETING",
    status: "APPROVED",
    components: [{ type: "BODY", text: "Hi {{1}}, your code is {{2}}" }],
  })
  .run();
importContacts(
  [
    { phone: "919800000001", name: "Asha Rao", tags: ["vip"], attributes: { code: "A1" }, isOptedIn: true },
    { phone: "919800000002", name: "Vikram", tags: ["vip"], attributes: { code: "B2" }, isOptedIn: true },
    { phone: "919800000003", name: "Neha", tags: ["vip"], attributes: { code: "C3" }, isOptedIn: true },
  ],
  true,
  "test",
);

function newCampaign(): string {
  const id = createWaCampaign({ name: "Launch", templateId: "tpl-1", parameters: ["contact.name", "attr.code"], segmentTags: ["vip"], phoneNumberIds: ["pn-a", "pn-b"], headerImageId: null });
  startWaCampaign(id, null);
  return id;
}

function statuses(campaignId: string) {
  return db.select().from(waMessages).where(eq(waMessages.campaignId, campaignId)).all();
}

function queuedSendJobs(): number {
  return db.select().from(jobs).where(eq(jobs.type, "waSend")).all().filter((job) => job.status === "queued").length;
}

beforeEach(() => {
  db.delete(jobs).run();
});

describe("handleWaSend", () => {
  it("rotates numbers, personalises each message and records failures in plain words", async () => {
    let sent = 0;
    const api = fakeFetch().on("POST", /pn-[ab]\/messages/, (request) => {
      const to = (jsonBody<{ to: string }>(request)).to;
      if (to === "919800000002") return Response.json({ error: { message: "rate", code: 131056 } }, { status: 400 });
      return Response.json({ messages: [{ id: `wamid.${++sent}` }] });
    });
    const id = newCampaign();
    await handleWaSend(id);

    const requests = api.find("POST", /messages/);
    expect(requests.map((request) => new URL(request.url).pathname.split("/")[2])).toEqual(["pn-a", "pn-b", "pn-a"]);
    const first = jsonBody<{ to: string; template: { name: string; components: { parameters: { text: string }[] }[] } }>(requests[0]);
    expect(first.template.name).toBe("launch_invite");
    expect(first.template.components[0].parameters.map((parameter) => parameter.text)).toEqual(["Asha", "A1"]);

    const rows = statuses(id);
    expect(rows.filter((row) => row.status === "sent")).toHaveLength(2);
    expect(rows.find((row) => row.status === "failed")?.error).toBe("Too many messages to this contact in a short time (131056)");
    expect(getWaCampaign(id).status).toBe("done");
  });

  it("backs off and queues another batch when WhatsApp throttles", async () => {
    fakeFetch().json("POST", /messages/, { error: { message: "throttled", code: 130429 } }, { status: 429 });
    const id = newCampaign();
    db.delete(jobs).run();
    await handleWaSend(id);

    expect(statuses(id).every((row) => row.status === "queued")).toBe(true);
    expect(queuedSendJobs()).toBe(1);
    expect(getWaCampaign(id).status).toBe("sending");
  });

  it("stops the campaign when the token is no longer valid", async () => {
    fakeFetch().json("POST", /messages/, { error: { message: "expired", code: 190 } }, { status: 401 });
    const id = newCampaign();
    await expect(handleWaSend(id)).rejects.toThrow();
    expect(getWaCampaign(id).status).toBe("failed");
  });
});
