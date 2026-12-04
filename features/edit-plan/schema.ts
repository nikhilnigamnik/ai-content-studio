import { z } from "zod";

import { CAPTION_STYLE_IDS, NO_LUT_VALUE, TRANSITION_IDS, type CaptionStyleId, type TransitionId } from "@/config/presets";

// Shape Claude returns. Ranges are enforced later in normalize-plan.ts because
// structured outputs do not guarantee numeric bounds.
export const editPlanSchema = z.object({
  title: z.string().describe("Short working title for this edit"),
  summary: z.string().describe("One or two sentences on the story and pacing of the edit"),
  hookText: z
    .string()
    .nullable()
    .describe("Optional on-screen hook for the first two seconds, max 6 words, or null"),
  musicStartSec: z
    .number()
    .describe("Where in the music track the edit starts, in seconds. Use 0 if unsure"),
  segments: z
    .array(
      z.object({
        sourceIndex: z
          .number()
          .optional()
          .describe("Which source clip the shot comes from, by its number in the brief. Only used for event edits"),
        sourceStart: z.number().describe("Start time in the source video, seconds"),
        sourceEnd: z.number().describe("End time in the source video, seconds"),
        focusX: z
          .number()
          .describe(
            "Horizontal centre of interest from 0 (left edge) to 1 (right edge), used when cropping to a vertical frame",
          ),
        reason: z.string().describe("Why this moment was chosen, a few words"),
        transitionIn: z
          .enum(TRANSITION_IDS)
          .optional()
          .describe("How this shot starts: a hard cut, or a crossfade from the previous shot. Ignored for the first shot"),
      }),
    )
    .describe("Shots in playback order"),
  grade: z.string().optional().describe("Colour grade: one LUT file name from the list in the brief, or none"),
  captionStyle: z.enum(CAPTION_STYLE_IDS).optional().describe("Caption style for speech and the hook line"),
});

export type EditPlanDraft = z.infer<typeof editPlanSchema>;

// What Claude must return: the same plan, with the look chosen for this edit,
// and for an event edit the source clip of every shot
export function buildRequestedPlanSchema(gradeOptions: string[], sourceCount = 1) {
  const segment = editPlanSchema.shape.segments.element.extend({ transitionIn: z.enum(TRANSITION_IDS) });
  return editPlanSchema.extend({
    segments: z.array(sourceCount > 1 ? segment.extend({ sourceIndex: z.number().describe(segment.shape.sourceIndex.description ?? "") }) : segment),
    grade: z.enum([NO_LUT_VALUE, ...gradeOptions] as [string, ...string[]]),
    captionStyle: z.enum(CAPTION_STYLE_IDS),
  });
}

export interface ResolvedClip {
  // Source clip of an event edit; single-video edits leave it out and use the edit's asset
  assetId?: string;
  sourceStart: number;
  duration: number;
  outStart: number;
  focusX: number;
  reason: string;
  // How this shot starts. Plans made before per-shot transitions leave it out and use the preset
  transition?: TransitionId;
}

export interface EditPlan {
  title: string;
  summary: string;
  hookText: string | null;
  musicStartSec: number;
  durationSec: number;
  clips: ResolvedClip[];
  // Look chosen for this edit; left out on older plans, which use the preset
  gradeLut?: string | null;
  captionStyle?: CaptionStyleId;
}
