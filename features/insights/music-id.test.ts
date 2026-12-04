import { describe, expect, it } from "vitest";

import { parseLookup } from "./music-id";

describe("parseLookup", () => {
  it("keeps confident recordings with artists", () => {
    const result = parseLookup({
      status: "ok",
      results: [
        { score: 0.93, recordings: [{ title: "Song A", artists: [{ name: "Artist 1" }, { name: "Artist 2" }] }] },
        { score: 0.2, recordings: [{ title: "Weak match" }] },
      ],
    });
    expect(result.status).toBe("matched");
    expect(result.matches).toEqual([{ title: "Song A", artist: "Artist 1, Artist 2", score: 0.93 }]);
  });

  it("reports no match for empty results", () => {
    expect(parseLookup({ status: "ok", results: [] }).status).toBe("no-match");
  });
});
