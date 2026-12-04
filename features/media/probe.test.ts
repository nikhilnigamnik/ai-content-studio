import { describe, expect, it } from "vitest";

import { parseProbeOutput, parseRecordedAt } from "./probe";

describe("parseRecordedAt", () => {
  it("prefers the phone's local capture time over creation_time", () => {
    const date = parseRecordedAt([
      { creation_time: "2026-11-20T15:00:00.000000Z", "com.apple.quicktime.creationdate": "2026-11-20T20:29:58+0530" },
    ]);
    expect(date?.toISOString()).toBe("2026-11-20T14:59:58.000Z");
  });

  it("falls back to the video stream's creation_time", () => {
    expect(parseRecordedAt([undefined, { creation_time: "2026-11-20T15:00:00Z" }])?.toISOString()).toBe("2026-11-20T15:00:00.000Z");
  });

  it("ignores missing, unparsable and unset-clock dates", () => {
    expect(parseRecordedAt([{ creation_time: "1970-01-01T00:00:00Z" }, { creation_time: "not a date" }])).toBeNull();
    expect(parseRecordedAt([undefined, undefined])).toBeNull();
  });
});

describe("parseProbeOutput", () => {
  it("reads duration, size, frame rate, audio and recording time", () => {
    const probe = parseProbeOutput({
      format: { duration: "12.5", tags: { creation_time: "2026-11-20T15:00:00Z" } },
      streams: [
        { codec_type: "video", width: 1920, height: 1080, r_frame_rate: "30000/1001" },
        { codec_type: "audio" },
      ],
    });
    expect(probe).toMatchObject({ durationSec: 12.5, width: 1920, height: 1080, fps: 29.97, hasVideo: true, hasAudio: true });
    expect(probe.recordedAt?.toISOString()).toBe("2026-11-20T15:00:00.000Z");
  });
});
