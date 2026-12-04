import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { streamFile } from "./http";

let dir: string;
let filePath: string;

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-http-"));
  filePath = path.join(dir, "clip.bin");
  await fs.writeFile(filePath, "0123456789");
});

afterAll(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

function request(range?: string): Request {
  return new Request("http://localhost/file", { headers: range ? { range } : {} });
}

describe("streamFile", () => {
  it("returns the whole file without a range", async () => {
    const response = await streamFile(request(), filePath, "video/mp4");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Length")).toBe("10");
    expect(await response.text()).toBe("0123456789");
  });

  it("returns a partial response for a byte range", async () => {
    const response = await streamFile(request("bytes=2-5"), filePath, "video/mp4");
    expect(response.status).toBe(206);
    expect(response.headers.get("Content-Range")).toBe("bytes 2-5/10");
    expect(await response.text()).toBe("2345");
  });

  it("clamps an open-ended range to the end of the file", async () => {
    const response = await streamFile(request("bytes=7-"), filePath, "video/mp4");
    expect(await response.text()).toBe("789");
  });

  it("rejects a range past the end and reports missing files", async () => {
    expect((await streamFile(request("bytes=20-30"), filePath, "video/mp4")).status).toBe(416);
    expect((await streamFile(request(), path.join(dir, "missing.mp4"), "video/mp4")).status).toBe(404);
  });
});
