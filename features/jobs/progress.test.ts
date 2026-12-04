import { describe, expect, it } from "vitest";

import { parseFfmpegProgressSec } from "./progress";

describe("parseFfmpegProgressSec", () => {
  it("reads the output position", () => {
    expect(parseFfmpegProgressSec("out_time_us=12500000")).toBe(12.5);
    expect(parseFfmpegProgressSec("out_time_us=0\r")).toBe(0);
  });

  it("ignores other keys and unknown values", () => {
    expect(parseFfmpegProgressSec("frame=120")).toBeNull();
    expect(parseFfmpegProgressSec("out_time_us=N/A")).toBeNull();
    expect(parseFfmpegProgressSec("progress=end")).toBeNull();
  });
});
