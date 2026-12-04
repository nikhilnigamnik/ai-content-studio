// Messages sent per worker job before it hands the queue back to other work
export const WHATSAPP_BATCH_SIZE = 50;
export const WHATSAPP_THROTTLE_BACKOFF_MS = 60_000;
// Meta limits how many unique people each number may start conversations with in a rolling 24 hours
export const MESSAGING_LIMIT_WINDOW_HOURS = 24;
export const DEFAULT_MESSAGING_TIER_LIMIT = 250;
export const MESSAGING_TIER_SAFETY_SHARE = 0.9;
export const WHATSAPP_OPT_OUT_WORDS = ["stop", "unsubscribe", "opt out", "optout", "cancel"];
export const WHATSAPP_CONTACT_FIELDS = { name: "contact.name", phone: "contact.phone" } as const;
export const WHATSAPP_ATTRIBUTE_PREFIX = "attr.";
// Meta error codes worth explaining in plain words
export const WHATSAPP_ERRORS: Record<number, string> = {
  130429: "Sending too fast for this number",
  131026: "Not a WhatsApp number",
  131047: "More than 24 hours since the contact last wrote; only templates can be sent",
  131049: "Meta held back this marketing message to protect engagement",
  131056: "Too many messages to this contact in a short time",
  132000: "The template's variables do not match",
  132001: "The template is not approved in this language",
  190: "The Meta token is no longer valid",
};
