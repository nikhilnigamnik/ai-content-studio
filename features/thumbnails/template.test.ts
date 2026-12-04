import { describe, expect, it } from "vitest";

import { buildComposeArgs, candidateTimes, hexToAssColor } from "./template";

describe("hexToAssColor", () => {
  it("reverses RGB into BGR with alpha", () => {
    expect(hexToAssColor("#ff3366")).toBe("&H006633FF");
    expect(hexToAssColor("#000000", 0x60)).toBe("&H60000000");
  });
});

describe("candidateTimes", () => {
  it("stays inside the video and avoids the ends", () => {
    const times = candidateTimes(30, 8);
    expect(times).toHaveLength(8);
    expect(times[0]).toBeGreaterThan(2);
    expect(times.at(-1)).toBeLessThan(28);
  });
});

describe("buildComposeArgs", () => {
  it("adds a logo overlay only when a logo is set", () => {
    const common = { framePath: "f.jpg", assFile: "t.ass", outputPath: "o.jpg", width: 1280, height: 720, shadeColor: "#111111" };
    expect(buildComposeArgs({ ...common, logoPath: null }).join(" ")).not.toContain("overlay");
    expect(buildComposeArgs({ ...common, logoPath: "logo.png" }).join(" ")).toContain("overlay=W-w-");
  });
});
