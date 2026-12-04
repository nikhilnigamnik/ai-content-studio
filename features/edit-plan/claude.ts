import fs from "node:fs/promises";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";

import {
  CLAUDE_FALLBACK_BETA,
  EDIT_PLAN_EFFORT,
  EDIT_PLAN_MAX_TOKENS,
  EDIT_PLAN_MODEL,
} from "@/config/ai";
import { PermanentJobError } from "@/features/jobs/errors";

import { buildEditPlanBrief, EDIT_PLAN_SYSTEM_PROMPT, type EditPlanPromptInput } from "./prompt";
import { editPlanSchema, type EditPlanDraft } from "./schema";

let client: Anthropic | null = null;

function getClient(): Anthropic {
  client ??= new Anthropic();
  return client;
}

async function buildContent(input: EditPlanPromptInput): Promise<Anthropic.Beta.BetaContentBlockParam[]> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    { type: "text", text: buildEditPlanBrief(input) },
  ];
  for (const keyframe of input.analysis.keyframes) {
    const data = await fs.readFile(keyframe.path);
    const scene = input.analysis.scenes[keyframe.sceneIndex];
    content.push({
      type: "text",
      text: `Keyframe at ${keyframe.time.toFixed(1)}s (scene ${keyframe.sceneIndex}: ${scene.start.toFixed(1)}s - ${scene.end.toFixed(1)}s)`,
    });
    content.push({
      type: "image",
      source: { type: "base64", media_type: "image/jpeg", data: data.toString("base64") },
    });
  }
  return content;
}

export async function requestEditPlan(input: EditPlanPromptInput): Promise<EditPlanDraft> {
  try {
    const response = await getClient().beta.messages.parse({
      model: EDIT_PLAN_MODEL,
      max_tokens: EDIT_PLAN_MAX_TOKENS,
      betas: [CLAUDE_FALLBACK_BETA],
      fallbacks: "default",
      system: EDIT_PLAN_SYSTEM_PROMPT,
      output_config: { effort: EDIT_PLAN_EFFORT, format: betaZodOutputFormat(editPlanSchema) },
      messages: [{ role: "user", content: await buildContent(input) }],
    });

    if (response.stop_reason === "refusal") {
      throw new PermanentJobError(
        `Claude declined to plan this edit (${response.stop_details?.category ?? "no category"})`,
      );
    }
    if (response.stop_reason === "max_tokens") {
      throw new Error("Edit plan was cut off at the token limit");
    }
    if (!response.parsed_output) {
      throw new Error("Claude returned an edit plan that did not match the schema");
    }
    return response.parsed_output;
  } catch (error) {
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError ||
      error instanceof Anthropic.BadRequestError
    ) {
      throw new PermanentJobError(`Claude API rejected the request: ${error.message}`, { cause: error });
    }
    // Errors raised before any request is sent, such as missing credentials
    if (error instanceof Anthropic.AnthropicError && !(error instanceof Anthropic.APIError)) {
      throw new PermanentJobError(
        "No Claude API credentials found. Add ANTHROPIC_API_KEY to .env.local and restart the worker.",
        { cause: error },
      );
    }
    throw error;
  }
}
