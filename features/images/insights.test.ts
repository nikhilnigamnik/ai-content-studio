import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { createTempDataDir } from "@/lib/testing/temp-data";

createTempDataDir();

const { db } = await import("@/lib/db");
const { jobs } = await import("@/lib/db-schema");
const { images } = await import("@/lib/db-schema-platform");
const { getImage } = await import("./service");
const { markImageInsightsFailed, requestImageInsights } = await import("./insights");

db.insert(images).values({ id: "img-1", title: "Poster", versions: [{ id: "v1", path: "/tmp/none.png", operation: "original", prompt: null, createdAt: "2026-12-04T00:00:00Z" }] }).run();

function queuedInsightJobs(): number {
  return db.select().from(jobs).where(eq(jobs.type, "imageInsights")).all().length;
}

describe("requestImageInsights", () => {
  it("queues one analysis even when asked twice", () => {
    requestImageInsights("img-1");
    requestImageInsights("img-1");
    expect(queuedInsightJobs()).toBe(1);
    expect(getImage("img-1").isAnalysing).toBe(true);
  });

  it("clears the working state and keeps the error when the job fails", () => {
    markImageInsightsFailed("img-1", "Claude was unavailable");
    const image = getImage("img-1");
    expect(image.isAnalysing).toBe(false);
    expect(image.insightsError).toBe("Claude was unavailable");
    requestImageInsights("img-1");
    expect(queuedInsightJobs()).toBe(2);
    expect(getImage("img-1").insightsError).toBeNull();
  });
});
