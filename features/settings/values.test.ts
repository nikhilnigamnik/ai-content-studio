import { describe, expect, it } from "vitest";

import type { FieldDef } from "@/config/settings-fields";

import { getAtPath, parseList, readFieldValues } from "./values";

describe("settings values", () => {
  it("splits lists on commas and new lines", () => {
    expect(parseList("one, two\nthree,,\n")).toEqual(["one", "two", "three"]);
  });

  it("reads typed values and skips secrets", () => {
    const fields: FieldDef[] = [
      { name: "name", label: "Name", type: "text" },
      { name: "tags", label: "Tags", type: "list" },
      { name: "budget", label: "Budget", type: "number" },
      { name: "isOn", label: "On", type: "checkbox" },
      { name: "token", label: "Token", type: "secret", secretKey: "x.token" },
    ];
    const form = new FormData();
    form.set("name", "  Studio ");
    form.set("tags", "a, b");
    form.set("budget", "500");
    form.set("isOn", "on");
    form.set("token", "should-not-appear");
    expect(readFieldValues(fields, form)).toEqual({ name: "Studio", tags: ["a", "b"], budget: 500, isOn: true });
  });

  it("reads a nested section", () => {
    expect(getAtPath({ google: { clientId: "abc" } }, "google")).toEqual({ clientId: "abc" });
    expect(getAtPath({ a: 1 }, undefined)).toEqual({ a: 1 });
  });
});
