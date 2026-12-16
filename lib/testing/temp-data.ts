import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { vi } from "vitest";

import { PermanentJobError } from "@/features/jobs/errors";

// Call before importing anything that touches the database: each test file gets its own SQLite file
export function createTempDataDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "studio-test-"));
  process.env.STUDIO_DATA_DIR = dir;
  return dir;
}

export function mockKeychain(initial: Record<string, string> = {}): Map<string, string> {
  const store = new Map(Object.entries(initial));
  vi.doMock("@/lib/secrets", () => ({
    getSecret: async (key: string) => store.get(key) ?? null,
    requireSecret: async (key: string, label: string) => {
      const value = store.get(key);
      if (!value) throw new PermanentJobError(`${label} is not set. Add it in Settings.`);
      return value;
    },
    setSecret: async (key: string, value: string) => void store.set(key, value),
    deleteSecret: async (key: string) => void store.delete(key),
  }));
  return store;
}

export function writeFakeFile(dir: string, name: string, bytes = 2048): string {
  const filePath = path.join(dir, name);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, Buffer.alloc(bytes, 7));
  return filePath;
}
