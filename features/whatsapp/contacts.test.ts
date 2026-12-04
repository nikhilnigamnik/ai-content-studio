import { describe, expect, it } from "vitest";

import { normalisePhone, parseContactsCsv } from "./contacts";
import { parseCsv } from "./csv";

describe("normalisePhone", () => {
  it("adds the default country code to local numbers", () => {
    expect(normalisePhone("098765 43210", "91")).toBe("919876543210");
  });
  it("keeps international numbers", () => {
    expect(normalisePhone("+44 7700 900123", "91")).toBe("447700900123");
    expect(normalisePhone("0044 7700 900123", "91")).toBe("447700900123");
  });
  it("rejects junk", () => {
    expect(normalisePhone("abc", "91")).toBeNull();
    expect(normalisePhone("123", "91")).toBeNull();
  });
});

describe("parseCsv", () => {
  it("handles quotes, commas and newlines", () => {
    expect(parseCsv('a,b\n"x, y","say ""hi"""\r\n')).toEqual([["a", "b"], ["x, y", 'say "hi"']]);
  });
});

describe("parseContactsCsv", () => {
  it("maps known columns and keeps the rest as attributes", () => {
    const { rows, skipped } = parseContactsCsv("Name,Phone,Tags,Opted_in,City\nAsha,9876543210,vip;pune,yes,Pune\nBad,12,,,\n", "91");
    expect(skipped).toBe(1);
    expect(rows[0]).toEqual({ phone: "919876543210", name: "Asha", tags: ["vip", "pune"], attributes: { city: "Pune" }, isOptedIn: true });
  });
  it("requires a phone column", () => {
    expect(() => parseContactsCsv("name\nAsha\n", "91")).toThrow(/phone/);
  });
});
