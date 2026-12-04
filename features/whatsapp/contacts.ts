import { randomUUID } from "node:crypto";

import { asc, eq } from "drizzle-orm";

import { recordAudit } from "@/features/audit/service";
import { db } from "@/lib/db";
import { waContacts, type WaContact } from "@/lib/db-schema-platform";

import { parseCsv } from "./csv";

export interface ContactRow {
  phone: string;
  name: string | null;
  tags: string[];
  attributes: Record<string, string>;
  isOptedIn: boolean | null;
}

const PHONE_HEADERS = ["phone", "mobile", "number", "whatsapp", "phone number"];
const TRUE_VALUES = ["yes", "y", "true", "1", "opted in", "opted-in"];

// WhatsApp wants digits with the country code and no leading zeros or plus sign
export function normalisePhone(raw: string, defaultCountryCode: string): string | null {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  let phone: string;
  if (trimmed.startsWith("+")) phone = digits;
  else if (digits.startsWith("00")) phone = digits.slice(2);
  // A single leading 0 is a domestic trunk prefix, so the rest is a local number
  else if (digits.startsWith("0") || digits.length <= 10) phone = `${defaultCountryCode}${digits.replace(/^0+/, "")}`;
  else phone = digits;
  return phone.length >= 8 && phone.length <= 15 ? phone : null;
}

export function parseContactsCsv(text: string, defaultCountryCode: string): { rows: ContactRow[]; skipped: number } {
  const [header, ...lines] = parseCsv(text);
  if (!header) return { rows: [], skipped: 0 };
  const columns = header.map((value) => value.trim().toLowerCase());
  const phoneIndex = columns.findIndex((column) => PHONE_HEADERS.includes(column));
  if (phoneIndex === -1) throw new Error("The CSV needs a phone column (phone, mobile or number)");

  const rows: ContactRow[] = [];
  let skipped = 0;
  for (const line of lines) {
    const phone = normalisePhone(line[phoneIndex] ?? "", defaultCountryCode);
    if (!phone) {
      skipped += 1;
      continue;
    }
    const row: ContactRow = { phone, name: null, tags: [], attributes: {}, isOptedIn: null };
    columns.forEach((column, index) => {
      const value = (line[index] ?? "").trim();
      if (index === phoneIndex || !value) return;
      if (column === "name") row.name = value;
      else if (column === "tags" || column === "segment" || column === "segments") row.tags = value.split(/[;|]/).map((tag) => tag.trim().toLowerCase()).filter(Boolean);
      else if (column === "opted_in" || column === "opt_in" || column === "consent") row.isOptedIn = TRUE_VALUES.includes(value.toLowerCase());
      else row.attributes[column.replace(/\s+/g, "_")] = value;
    });
    rows.push(row);
  }
  return { rows, skipped };
}

// Rows without a consent column take the user's confirmation; an explicit "no" is respected
export function importContacts(rows: ContactRow[], hasConfirmedConsent: boolean, source: string): { added: number; updated: number } {
  let added = 0;
  let updated = 0;
  db.transaction((tx) => {
    for (const row of rows) {
      const isOptedIn = row.isOptedIn ?? hasConfirmedConsent;
      const existing = tx.select().from(waContacts).where(eq(waContacts.phone, row.phone)).get();
      if (existing) {
        tx.update(waContacts)
          .set({
            name: row.name ?? existing.name,
            tags: [...new Set([...existing.tags, ...row.tags])],
            attributes: { ...existing.attributes, ...row.attributes },
            // Never re-subscribe someone who opted out
            isOptedIn: existing.optedOutAt ? false : isOptedIn || existing.isOptedIn,
            optInSource: isOptedIn && !existing.isOptedIn ? source : existing.optInSource,
            updatedAt: new Date(),
          })
          .where(eq(waContacts.id, existing.id))
          .run();
        updated += 1;
      } else {
        tx.insert(waContacts)
          .values({ id: randomUUID(), phone: row.phone, name: row.name, tags: row.tags, attributes: row.attributes, isOptedIn, optInSource: isOptedIn ? source : null })
          .run();
        added += 1;
      }
    }
  });
  recordAudit("user", "whatsapp.contacts_imported", null, { added, updated, source });
  return { added, updated };
}

export function listContacts(): WaContact[] {
  return db.select().from(waContacts).orderBy(asc(waContacts.name)).all();
}

export function getContactByPhone(phone: string): WaContact | undefined {
  return db.select().from(waContacts).where(eq(waContacts.phone, phone)).get();
}

export function contactsForSegment(tags: string[]): WaContact[] {
  return listContacts().filter((contact) => contact.isOptedIn && !contact.optedOutAt && (tags.length === 0 || tags.some((tag) => contact.tags.includes(tag))));
}

export function listSegments(): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const contact of listContacts()) {
    if (!contact.isOptedIn || contact.optedOutAt) continue;
    for (const tag of contact.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count);
}

export function setOptIn(contactId: string, isOptedIn: boolean): void {
  db.update(waContacts)
    .set({ isOptedIn, optedOutAt: isOptedIn ? null : new Date(), optInSource: isOptedIn ? "manual" : undefined, updatedAt: new Date() })
    .where(eq(waContacts.id, contactId))
    .run();
  recordAudit("user", isOptedIn ? "whatsapp.opt_in" : "whatsapp.opt_out", contactId);
}

export function optOutByPhone(phone: string, reason: string): void {
  const contact = getContactByPhone(phone);
  if (!contact || contact.optedOutAt) return;
  db.update(waContacts).set({ isOptedIn: false, optedOutAt: new Date(), updatedAt: new Date() }).where(eq(waContacts.id, contact.id)).run();
  recordAudit("system", "whatsapp.opt_out", contact.id, { reason });
}

export function deleteContact(contactId: string): void {
  db.delete(waContacts).where(eq(waContacts.id, contactId)).run();
}
