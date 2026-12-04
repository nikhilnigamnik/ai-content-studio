import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { DATA_PATHS } from "@/config/paths";

vi.mock("@/lib/secrets", () => ({ getSecret: async () => "test-signing-key", setSecret: async () => undefined }));
vi.mock("@/features/settings/service", () => ({ getSettings: () => ({ publicBaseUrl: "https://studio.example.test/" }) }));

const { createPublicMediaUrl, resolvePublicMediaToken } = await import("./public-media");

const file = path.join(DATA_PATHS.renders, "abc.mp4");
const tokenOf = (url: string) => url.split("/api/public/media/")[1];

describe("public media links", () => {
  it("round-trips a file inside the data folder", async () => {
    const url = await createPublicMediaUrl(file);
    expect(url.startsWith("https://studio.example.test/api/public/media/")).toBe(true);
    expect(await resolvePublicMediaToken(tokenOf(url))).toBe(file);
  });

  it("rejects expired and tampered tokens", async () => {
    const url = await createPublicMediaUrl(file, Date.now() - 7 * 60 * 60_000);
    expect(await resolvePublicMediaToken(tokenOf(url))).toBeNull();
    const fresh = tokenOf(await createPublicMediaUrl(file));
    expect(await resolvePublicMediaToken(`x${fresh}`)).toBeNull();
  });

  it("refuses files outside the data folder", async () => {
    await expect(createPublicMediaUrl("/etc/passwd")).rejects.toThrow(/Only files Studio created/);
  });
});
