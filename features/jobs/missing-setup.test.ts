import { describe, expect, it } from "vitest";

import { createTempDataDir, mockKeychain } from "@/lib/testing/temp-data";

createTempDataDir();
mockKeychain();

const { PermanentJobError } = await import("./errors");
const { requireMetaId } = await import("@/features/connections/meta");
const { syncWhatsappAccount } = await import("@/features/whatsapp/cloud-api");
const { handlePerformanceReport } = await import("@/features/publishing/stats");

describe("jobs that need setup first", () => {
  it("does not retry a missing Meta ID", async () => {
    expect(() => requireMetaId("wabaId", "WhatsApp Business account ID")).toThrow(PermanentJobError);
    await expect(syncWhatsappAccount()).rejects.toBeInstanceOf(PermanentJobError);
  });

  it("does not retry a performance report with no published posts", async () => {
    await expect(handlePerformanceReport()).rejects.toBeInstanceOf(PermanentJobError);
  });
});
