import { z } from "zod";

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
        sourceStart: z.number().describe("Start time in the source video, seconds"),
        sourceEnd: z.number().describe("End time in the source video, seconds"),
        focusX: z
          .number()
          .describe(
            "Horizontal centre of interest from 0 (left edge) to 1 (right edge), used when cropping to a vertical frame",
          ),
        reason: z.string().describe("Why this moment was chosen, a few words"),
      }),
    )
    .describe("Shots in playback order"),
});

export type EditPlanDraft = z.infer<typeof editPlanSchema>;

export interface ResolvedClip {
  sourceStart: number;
  duration: number;
  outStart: number;
  focusX: number;
  reason: string;
}

export interface EditPlan {
  title: string;
  summary: string;
  hookText: string | null;
  musicStartSec: number;
  durationSec: number;
  clips: ResolvedClip[];
}
