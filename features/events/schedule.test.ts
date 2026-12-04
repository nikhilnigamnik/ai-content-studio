import { describe, expect, it } from "vitest";

import { orderedPackFormats, proposedPostTime } from "./schedule";

describe("orderedPackFormats", () => {
  it("puts formats in posting order and drops unknown ones", () => {
    expect(orderedPackFormats(["youtube", "made-up", "reels", "linkedin"])).toEqual(["reels", "linkedin", "youtube"]);
  });
});

describe("proposedPostTime", () => {
  it("proposes one post a day at the set local time", () => {
    const start = new Date(2026, 11, 5, 9, 15);
    expect(proposedPostTime(start, 0)).toEqual(new Date(2026, 11, 5, 18, 30));
    expect(proposedPostTime(start, 3)).toEqual(new Date(2026, 11, 8, 18, 30));
  });
});
