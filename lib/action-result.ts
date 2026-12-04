import type { ActionResult } from "@/types/common";

// Server actions return a result object instead of throwing, so the UI can show the message
export async function toResult<T>(run: () => T | Promise<T>): Promise<ActionResult<T>> {
  try {
    return { success: true, data: await run() };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Something went wrong" };
  }
}
