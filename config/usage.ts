// Estimates only. Claude prices from the Claude API model reference, FLUX from Cloudflare's Workers AI
// pricing page, both checked 2026-12-04. Update here when prices change; past rows keep their cost.
export const PRICES_CHECKED_ON = "2026-12-04";

export interface ClaudePrice {
  inputPerMTok: number;
  outputPerMTok: number;
  cacheReadPerMTok: number;
  cacheWritePerMTok: number;
}

// Cache writes are 1.25x input for the 5-minute cache
export const CLAUDE_PRICES_USD: Record<string, ClaudePrice> = {
  "claude-opus-5-5": { inputPerMTok: 4, outputPerMTok: 20, cacheReadPerMTok: 0.2, cacheWritePerMTok: 5 },
  "claude-sonnet-5-5": { inputPerMTok: 2, outputPerMTok: 10, cacheReadPerMTok: 0.1, cacheWritePerMTok: 2.5 },
  "claude-haiku-5-5": { inputPerMTok: 0.1, outputPerMTok: 0.5, cacheReadPerMTok: 0.01, cacheWritePerMTok: 0.125 },
};

// An unknown model (such as a server-side fallback) is priced as the most expensive one listed
export const UNKNOWN_CLAUDE_PRICE = CLAUDE_PRICES_USD["claude-opus-5-5"];

// FLUX.2 klein: first output megapixel, then each further output or input megapixel
export const FLUX_FIRST_MEGAPIXEL_USD = 0.015;
export const FLUX_EXTRA_MEGAPIXEL_USD = 0.002;

export const USAGE_MONTHS_SHOWN = 6;
