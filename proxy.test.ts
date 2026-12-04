import { describe, expect, it } from "vitest";

import { isLocalRequest } from "./proxy";

describe("isLocalRequest", () => {
  it("accepts loopback hosts", () => {
    expect(isLocalRequest("127.0.0.1:3000", false)).toBe(true);
    expect(isLocalRequest("localhost:3000", false)).toBe(true);
    expect(isLocalRequest("[::1]:3000", false)).toBe(true);
  });

  it("rejects public hosts and anything that came through the tunnel", () => {
    expect(isLocalRequest("studio.example.com", false)).toBe(false);
    expect(isLocalRequest("127.0.0.1:3000", true)).toBe(false);
    expect(isLocalRequest(null, false)).toBe(false);
  });
});
