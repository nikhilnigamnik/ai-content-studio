import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import { isValidSignature } from "./webhook";

describe("isValidSignature", () => {
  const body = '{"object":"whatsapp_business_account"}';
  const secret = "test-secret";
  const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

  it("accepts a matching signature", () => {
    expect(isValidSignature(body, signature, secret)).toBe(true);
  });
  it("rejects a tampered body, a wrong secret or a missing header", () => {
    expect(isValidSignature(`${body} `, signature, secret)).toBe(false);
    expect(isValidSignature(body, signature, "other")).toBe(false);
    expect(isValidSignature(body, null, secret)).toBe(false);
  });
});
