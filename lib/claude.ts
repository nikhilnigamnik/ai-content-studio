import fs from "node:fs/promises";
import path from "node:path";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

import { CLAUDE_FALLBACK_BETA, type ClaudeTask } from "@/config/ai";
import { PermanentJobError } from "@/features/jobs/errors";
import { recordClaudeUsage } from "@/features/usage/service";

export type ContentBlock = Anthropic.Beta.BetaContentBlockParam;

const IMAGE_MEDIA_TYPES: Record<string, "image/jpeg" | "image/png" | "image/webp"> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

let client: Anthropic | null = null;

function getClient(): Anthropic {
  client ??= new Anthropic();
  return client;
}

export async function imageBlock(filePath: string): Promise<ContentBlock> {
  const mediaType = IMAGE_MEDIA_TYPES[path.extname(filePath).toLowerCase()];
  if (!mediaType) throw new Error(`Unsupported image type for Claude: ${filePath}`);
  const data = await fs.readFile(filePath);
  return { type: "image", source: { type: "base64", media_type: mediaType, data: data.toString("base64") } };
}

export function textBlock(text: string): ContentBlock {
  return { type: "text", text };
}

interface StructuredRequest<Schema extends z.ZodType> {
  task: ClaudeTask;
  label: string;
  system: string;
  content: ContentBlock[];
  schema: Schema;
}

export async function requestStructured<Schema extends z.ZodType>({
  task,
  label,
  system,
  content,
  schema,
}: StructuredRequest<Schema>): Promise<z.infer<Schema>> {
  try {
    const response = await getClient().beta.messages.parse({
      model: task.model,
      max_tokens: task.maxTokens,
      betas: [CLAUDE_FALLBACK_BETA],
      fallbacks: "default",
      system,
      output_config: { effort: task.effort, format: betaZodOutputFormat(schema) },
      messages: [{ role: "user", content }],
    });

    recordClaudeUsage(label, response.model, {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
      cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
    });
    if (response.stop_reason === "refusal") {
      throw new PermanentJobError(`Claude declined the ${label} (${response.stop_details?.category ?? "no category"})`);
    }
    if (response.stop_reason === "max_tokens") throw new Error(`The ${label} was cut off at the token limit`);
    if (!response.parsed_output) throw new Error(`Claude returned a ${label} that did not match the schema`);
    return response.parsed_output;
  } catch (error) {
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError ||
      error instanceof Anthropic.BadRequestError
    ) {
      throw new PermanentJobError(`Claude API rejected the ${label} request: ${error.message}`, { cause: error });
    }
    // Errors raised before any request is sent, such as missing credentials
    if (error instanceof Anthropic.AnthropicError && !(error instanceof Anthropic.APIError)) {
      throw new PermanentJobError(
        "No Claude API credentials found. Add ANTHROPIC_API_KEY to .env.local and restart Studio.",
        { cause: error },
      );
    }
    throw error;
  }
}
