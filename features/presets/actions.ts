"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { NO_LUT_VALUE } from "@/config/presets";
import type { ActionResult } from "@/types/common";

import { presetFormSchema, toPresetDraft } from "./schema";
import { archivePreset, createPreset, listLutFiles, updatePreset } from "./service";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong";
}

export async function savePresetAction(
  _previous: ActionResult<string>,
  formData: FormData,
): Promise<ActionResult<string>> {
  const parsed = presetFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };

  const input = parsed.data;
  if (input.lutFile !== NO_LUT_VALUE && !(await listLutFiles()).includes(input.lutFile)) {
    return { success: false, error: `Grade ${input.lutFile} is not in the LUT folder` };
  }

  try {
    const draft = toPresetDraft(input);
    const id = input.id ? input.id : createPreset(draft);
    if (input.id) updatePreset(input.id, draft);
    refresh();
    return { success: true, data: id };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function deletePresetAction(id: string): Promise<ActionResult> {
  const parsed = z.string().min(1).safeParse(id);
  if (!parsed.success) return { success: false, error: "Unknown preset" };
  try {
    archivePreset(parsed.data);
    refresh();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
}
