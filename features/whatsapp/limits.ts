import { addHours, subHours } from "date-fns";
import { and, countDistinct, eq, gte, min } from "drizzle-orm";

import { DEFAULT_MESSAGING_TIER_LIMIT, MESSAGING_LIMIT_WINDOW_HOURS, MESSAGING_TIER_SAFETY_SHARE } from "@/config/whatsapp";
import { getSettings } from "@/features/settings/service";
import { db } from "@/lib/db";
import { waMessages } from "@/lib/db-schema-platform";

export interface NumberCapacity {
  phoneNumberId: string;
  // Unique people this number may still start conversations with in the rolling window; null is unlimited
  remaining: number | null;
  sentInWindow: number;
  limit: number | null;
  resetsAt: Date | null;
}

// Meta reports tiers as TIER_250, TIER_2K, TIER_10K, TIER_100K or TIER_UNLIMITED
export function tierLimit(messagingLimit: string | null): number | null {
  if (!messagingLimit) return DEFAULT_MESSAGING_TIER_LIMIT;
  if (/UNLIMITED/i.test(messagingLimit)) return null;
  const match = /TIER_(\d+)(K)?/i.exec(messagingLimit);
  if (!match) return DEFAULT_MESSAGING_TIER_LIMIT;
  return Number(match[1]) * (match[2] ? 1000 : 1);
}

// Stays a little under the tier so replies to other campaigns or manual chats do not tip it over
export function safeLimit(limit: number | null): number | null {
  return limit === null ? null : Math.floor(limit * MESSAGING_TIER_SAFETY_SHARE);
}

export function numberCapacity(phoneNumberId: string, now = new Date()): NumberCapacity {
  const number = getSettings("whatsappAccount").numbers.find((item) => item.id === phoneNumberId);
  const limit = safeLimit(tierLimit(number?.messagingLimit ?? null));
  const since = subHours(now, MESSAGING_LIMIT_WINDOW_HOURS);
  const row = db
    .select({ recipients: countDistinct(waMessages.contactId), oldest: min(waMessages.sentAt) })
    .from(waMessages)
    .where(and(eq(waMessages.phoneNumberId, phoneNumberId), gte(waMessages.sentAt, since)))
    .get();
  const sentInWindow = row?.recipients ?? 0;
  return {
    phoneNumberId,
    limit,
    sentInWindow,
    remaining: limit === null ? null : Math.max(0, limit - sentInWindow),
    resetsAt: row?.oldest ? addHours(row.oldest, MESSAGING_LIMIT_WINDOW_HOURS) : null,
  };
}

// The number to send the next message from: the next in rotation that still has room today
export function pickNumber(capacities: NumberCapacity[], startIndex: number): NumberCapacity | null {
  for (let offset = 0; offset < capacities.length; offset += 1) {
    const candidate = capacities[(startIndex + offset) % capacities.length];
    if (candidate.remaining === null || candidate.remaining > 0) return candidate;
  }
  return null;
}

// When the first number frees up again, for a campaign that has used every number's limit
export function nextResetAt(capacities: NumberCapacity[], now = new Date()): Date {
  const resets = capacities.map((capacity) => capacity.resetsAt?.getTime()).filter((time): time is number => time !== undefined);
  return resets.length > 0 ? new Date(Math.max(now.getTime(), Math.min(...resets))) : addHours(now, 1);
}
