"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { CAPTION_STYLE_IDS, TRANSITION_IDS } from "@/config/presets";
import { ROUTES } from "@/config/routes";
import type { ActionResult } from "@/types/common";

import { deleteEdit, regenerateEdit, renderFinalVersion, saveManualPlan } from "./review";

const manualPlanSchema = z.object({
  editId: z.string().min(1),
  hookText: z.string().max(80).nullable(),
  clips: z
    .array(
      z.object({
        assetId: z.string().min(1).optional(),
        sourceStart: z.number().finite(),
        duration: z.number().finite().positive(),
        focusX: z.number().finite(),
        reason: z.string().max(200),
        transition: z.enum(TRANSITION_IDS),
      }),
    )
    .min(1, "Keep at least one shot")
    .max(200),
  look: z.object({
    // A LUT file name in the data folder; the renderer skips names it cannot find
    gradeLut: z.string().regex(/^[\w.-]+\.cube$/).nullable(),
    captionStyle: z.enum(CAPTION_STYLE_IDS),
  }),
});

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong";
}

export async function saveShotsAction(input: z.input<typeof manualPlanSchema>): Promise<ActionResult> {
  const parsed = manualPlanSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  try {
    saveManualPlan(parsed.data.editId, parsed.data.clips, parsed.data.hookText, parsed.data.look);
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
  refresh();
  return { success: true };
}

const regenerateSchema = z.object({
  editId: z.string().min(1),
  instructions: z.string().trim().max(2000),
});

export async function regenerateAction(input: z.input<typeof regenerateSchema>): Promise<ActionResult<string>> {
  const parsed = regenerateSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  try {
    const id = regenerateEdit(parsed.data.editId, parsed.data.instructions || null);
    return { success: true, data: id };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function renderFinalAction(editId: string): Promise<ActionResult<string>> {
  try {
    return { success: true, data: renderFinalVersion(z.string().min(1).parse(editId)) };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function deleteEditAction(editId: string): Promise<ActionResult> {
  try {
    await deleteEdit(z.string().min(1).parse(editId));
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
  redirect(ROUTES.home);
}
