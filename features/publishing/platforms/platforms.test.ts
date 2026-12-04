import { describe, expect, it } from "vitest";

import { escapeLittleText, linkedInCommentary } from "./linkedin";
import { youtubeTags } from "./youtube";

describe("LinkedIn commentary", () => {
  it("escapes reserved characters", () => {
    expect(escapeLittleText("Tickets (early) @ 50% #1")).toBe("Tickets \\(early\\) \\@ 50% \\#1");
  });
  it("turns hashtags into hashtag markup", () => {
    expect(linkedInCommentary("Hello", ["#Launch"])).toBe("Hello\n\n{hashtag|\\#|Launch}");
  });
});

describe("youtubeTags", () => {
  it("strips # and stays under 500 characters", () => {
    const tags = youtubeTags(Array.from({ length: 60 }, (_, index) => `#tag-number-${index}`));
    expect(tags[0]).toBe("tag-number-0");
    expect(tags.join(",").length).toBeLessThanOrEqual(500);
  });
});
