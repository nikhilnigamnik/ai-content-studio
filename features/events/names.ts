import { db } from "@/lib/db";
import { events } from "@/lib/db-schema";

export function listEventNames(): Map<string, string> {
  return new Map(db.select({ id: events.id, name: events.name }).from(events).all().map((event) => [event.id, event.name]));
}
