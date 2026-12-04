import type { FieldDef } from "@/config/settings-fields";

export type FieldValue = string | number | boolean | string[] | null;
export type FieldValues = Record<string, FieldValue>;

export function getAtPath(value: unknown, path: string | undefined): Record<string, unknown> {
  if (!path) return (value ?? {}) as Record<string, unknown>;
  return ((value as Record<string, unknown>)?.[path] ?? {}) as Record<string, unknown>;
}

export function parseList(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

// Turns submitted form text into typed values; zod validates them afterwards
export function readFieldValues(fields: FieldDef[], formData: FormData): FieldValues {
  const values: FieldValues = {};
  for (const field of fields) {
    if (field.type === "secret") continue;
    const raw = formData.get(field.name);
    if (field.type === "checkbox") values[field.name] = raw === "on";
    else if (field.type === "list") values[field.name] = parseList(String(raw ?? ""));
    else if (field.type === "number") values[field.name] = raw === null || raw === "" ? null : Number(raw);
    else if (field.name === "logoPath") values[field.name] = String(raw ?? "").trim() || null;
    else values[field.name] = String(raw ?? "").trim();
  }
  return values;
}
