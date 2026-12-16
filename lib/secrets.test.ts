import { describe, expect, it, vi } from "vitest";

import { PermanentJobError } from "@/features/jobs/errors";

import { CommandError } from "./process";

// security(1) exits 44 when the Keychain item does not exist
vi.mock("./process", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./process")>()),
  runCommand: async () => {
    throw new CommandError("security", 44, "The specified item could not be found");
  },
}));

const { requireSecret } = await import("./secrets");

describe("requireSecret", () => {
  it("fails without retrying when the secret is not in the Keychain", async () => {
    await expect(requireSecret("meta-token", "Meta system user token")).rejects.toBeInstanceOf(PermanentJobError);
  });
});
