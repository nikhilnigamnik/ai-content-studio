import { CLAUDE_TASKS } from "@/config/ai";
import { imageBlock, requestStructured, textBlock, type ContentBlock } from "@/lib/claude";

import { buildEditPlanBrief, EDIT_PLAN_SYSTEM_PROMPT, type EditPlanPromptInput } from "./prompt";
import { buildRequestedPlanSchema, type EditPlanDraft } from "./schema";

async function buildContent(input: EditPlanPromptInput): Promise<ContentBlock[]> {
  const content: ContentBlock[] = [textBlock(buildEditPlanBrief(input))];
  for (const keyframe of input.analysis.keyframes) {
    const scene = input.analysis.scenes[keyframe.sceneIndex];
    content.push(
      textBlock(
        `Keyframe at ${keyframe.time.toFixed(1)}s (scene ${keyframe.sceneIndex}: ${scene.start.toFixed(1)}s - ${scene.end.toFixed(1)}s)`,
      ),
      await imageBlock(keyframe.path),
    );
  }
  return content;
}

export async function requestEditPlan(input: EditPlanPromptInput): Promise<EditPlanDraft> {
  return requestStructured({
    task: CLAUDE_TASKS.editPlan,
    label: "edit plan",
    system: EDIT_PLAN_SYSTEM_PROMPT,
    content: await buildContent(input),
    schema: buildRequestedPlanSchema(input.gradeOptions),
  });
}
