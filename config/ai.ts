export const CLAUDE_FALLBACK_BETA = "server-side-fallback-2026-07-01";

export type ClaudeEffort = "low" | "medium" | "high";

export interface ClaudeTask {
  model: string;
  effort: ClaudeEffort;
  maxTokens: number;
}

// Edit plans and ad decisions (real money) get the strongest model; copywriting uses a faster one
export const CLAUDE_TASKS = {
  editPlan: { model: "claude-opus-5-5", effort: "high", maxTokens: 16000 },
  contentAnalysis: { model: "claude-sonnet-5-5", effort: "medium", maxTokens: 4000 },
  postCopy: { model: "claude-sonnet-5-5", effort: "medium", maxTokens: 6000 },
  thumbnail: { model: "claude-sonnet-5-5", effort: "medium", maxTokens: 3000 },
  imageEdit: { model: "claude-sonnet-5-5", effort: "low", maxTokens: 1500 },
  performance: { model: "claude-sonnet-5-5", effort: "medium", maxTokens: 4000 },
  adPlan: { model: "claude-opus-5-5", effort: "high", maxTokens: 8000 },
  adOptimise: { model: "claude-opus-5-5", effort: "high", maxTokens: 6000 },
  adCreative: { model: "claude-sonnet-5-5", effort: "medium", maxTokens: 2000 },
} as const satisfies Record<string, ClaudeTask>;

export const DEFAULT_WHISPER_MODEL = "mlx-community/whisper-large-v3-turbo";
