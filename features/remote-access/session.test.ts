import { describe, expect, it } from "vitest";

import { createSessionToken, isValidSessionToken, passwordMatches } from "./session";

const secrets = { password: "correct horse battery", sessionKey: "a".repeat(64) };

describe("remote sessions", () => {
  it("accepts its own token until it expires", () => {
    const now = Date.now();
    const token = createSessionToken(secrets, now);
    expect(isValidSessionToken(token, secrets, now + 1000)).toBe(true);
    expect(isValidSessionToken(token, secrets, now + 31 * 24 * 60 * 60_000)).toBe(false);
  });

  it("rejects tampered, malformed and foreign tokens", () => {
    const token = createSessionToken(secrets);
    const [payload, signature] = token.split(".");
    const later = Buffer.from(JSON.stringify({ e: Date.now() + 10 ** 12 })).toString("base64url");
    expect(isValidSessionToken(`${later}.${signature}`, secrets)).toBe(false);
    expect(isValidSessionToken(`${payload}.x${signature}`, secrets)).toBe(false);
    expect(isValidSessionToken(`${token}.extra`, secrets)).toBe(false);
    expect(isValidSessionToken("", secrets)).toBe(false);
    expect(isValidSessionToken(token, { ...secrets, sessionKey: "b".repeat(64) })).toBe(false);
  });

  it("ends every session when the password changes", () => {
    const token = createSessionToken(secrets);
    expect(isValidSessionToken(token, { ...secrets, password: "a new password!" })).toBe(false);
  });

  it("compares passwords exactly", () => {
    expect(passwordMatches("correct horse battery", secrets.password)).toBe(true);
    expect(passwordMatches("correct horse batter", secrets.password)).toBe(false);
    expect(passwordMatches("", secrets.password)).toBe(false);
  });
});
