import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { directorySize, fileExists, freeDiskBytes } from "./files";

let dir: string;

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-files-"));
  await fs.mkdir(path.join(dir, "nested"));
  await fs.writeFile(path.join(dir, "a.bin"), Buffer.alloc(100));
  await fs.writeFile(path.join(dir, "nested", "b.bin"), Buffer.alloc(50));
});

afterAll(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

describe("file helpers", () => {
  it("adds up nested file sizes and treats a missing folder as empty", async () => {
    expect(await directorySize(dir)).toBe(150);
    expect(await directorySize(path.join(dir, "missing"))).toBe(0);
  });

  it("checks whether a file exists", async () => {
    expect(await fileExists(path.join(dir, "a.bin"))).toBe(true);
    expect(await fileExists(path.join(dir, "nope.bin"))).toBe(false);
  });

  it("reports free disk space", async () => {
    expect(await freeDiskBytes(dir)).toBeGreaterThan(0);
  });
});
