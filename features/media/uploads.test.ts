import path from "node:path";

import { describe, expect, it } from "vitest";

import { DATA_PATHS } from "@/config/paths";

import { isUploadedCopy, safeFileName, uploadIdFor } from "./uploads";

describe("uploadIdFor", () => {
  it("gives the same file the same id and a different file another", () => {
    const file = { fileName: "night.mov", size: 1000, lastModified: 1 };
    expect(uploadIdFor(file)).toBe(uploadIdFor({ ...file }));
    expect(uploadIdFor(file)).not.toBe(uploadIdFor({ ...file, size: 1001 }));
    expect(uploadIdFor(file)).toMatch(/^[a-f0-9]{32}$/);
  });
});

describe("safeFileName", () => {
  it("drops folders and unsafe characters", () => {
    expect(safeFileName("../../etc/passwd.mov")).toBe("passwd.mov");
    expect(safeFileName("Launch night: take 2?.mov")).toBe("Launch night_ take 2_.mov");
    expect(safeFileName("..hidden.mp4")).toBe("hidden.mp4");
  });
});

describe("isUploadedCopy", () => {
  it("only claims files inside Studio's uploaded folder", () => {
    expect(isUploadedCopy(path.join(DATA_PATHS.uploaded, "night.mov"))).toBe(true);
    expect(isUploadedCopy(path.join(DATA_PATHS.inbox, "night.mov"))).toBe(false);
    expect(isUploadedCopy(`${DATA_PATHS.uploaded}-other/night.mov`)).toBe(false);
  });
});
