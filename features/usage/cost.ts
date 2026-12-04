import { CLAUDE_PRICES_USD, FLUX_EXTRA_MEGAPIXEL_USD, FLUX_FIRST_MEGAPIXEL_USD, UNKNOWN_CLAUDE_PRICE } from "@/config/usage";

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

const MILLION = 1_000_000;

// Model ids can carry a date or region suffix; match on the family id
function priceFor(model: string) {
  const key = Object.keys(CLAUDE_PRICES_USD).find((id) => model === id || model.startsWith(`${id}-`));
  return key ? CLAUDE_PRICES_USD[key] : UNKNOWN_CLAUDE_PRICE;
}

export function claudeCostUsd(model: string, usage: TokenUsage): number {
  const price = priceFor(model);
  return (
    (usage.inputTokens * price.inputPerMTok +
      usage.outputTokens * price.outputPerMTok +
      usage.cacheReadTokens * price.cacheReadPerMTok +
      usage.cacheWriteTokens * price.cacheWritePerMTok) /
    MILLION
  );
}

export function megapixels(width: number, height: number): number {
  return (width * height) / MILLION;
}

export function fluxCostUsd(outputMegapixels: number, inputMegapixels: number): number {
  const extraOutput = Math.max(0, Math.ceil(outputMegapixels) - 1);
  return FLUX_FIRST_MEGAPIXEL_USD + (extraOutput + Math.ceil(inputMegapixels)) * FLUX_EXTRA_MEGAPIXEL_USD;
}
