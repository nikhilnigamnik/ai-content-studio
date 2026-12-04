import { CLAUDE_TASKS } from "@/config/ai";
import { EVENT_MAX_KEYFRAMES } from "@/config/events";
import { imageBlock, requestStructured, textBlock, type ContentBlock } from "@/lib/claude";

import { buildEditPlanBrief, EDIT_PLAN_SYSTEM_PROMPT, EVENT_PLAN_RULES, selectKeyframes, type EditPlanPromptInput } from "./prompt";
import { buildRequestedPlanSchema, type EditPlanDraft } from "./schema";

async function buildContent(input: EditPlanPromptInput): Promise<ContentBlock[]> {
  const content: ContentBlock[] = [textBlock(buildEditPlanBrief(input))];
  const isEvent = input.sources.length > 1;
  const keyframes = isEvent ? selectKeyframes(input.sources, EVENT_MAX_KEYFRAMES) : [input.sources[0].analysis.keyframes];
  for (const [sourceIndex, sourceKeyframes] of keyframes.entries()) {
    const { analysis } = input.sources[sourceIndex];
    for (const keyframe of sourceKeyframes) {
      const scene = analysis.scenes[keyframe.sceneIndex];
      const where = `${keyframe.time.toFixed(1)}s (scene ${keyframe.sceneIndex}: ${scene.start.toFixed(1)}s - ${scene.end.toFixed(1)}s)`;
      content.push(textBlock(isEvent ? `Source ${sourceIndex}, keyframe at ${where}` : `Keyframe at ${where}`), await imageBlock(keyframe.path));
    }
  }
  return content;
}

export async function requestEditPlan(input: EditPlanPromptInput): Promise<EditPlanDraft> {
  const isEvent = input.sources.length > 1;
  return requestStructured({
    task: CLAUDE_TASKS.editPlan,
    label: isEvent ? "event edit plan" : "edit plan",
    system: isEvent ? `${EDIT_PLAN_SYSTEM_PROMPT}\n${EVENT_PLAN_RULES}` : EDIT_PLAN_SYSTEM_PROMPT,
    content: await buildContent(input),
    schema: buildRequestedPlanSchema(input.gradeOptions, input.sources.length),
  });
}
