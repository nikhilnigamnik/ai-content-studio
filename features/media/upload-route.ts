import { ZodError } from "zod";

import { createLogger } from "@/lib/logger";

import { UploadError } from "./uploads";

const log = createLogger("upload");

export function uploadErrorResponse(error: unknown): Response {
  if (error instanceof UploadError) return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError) return Response.json({ error: error.issues[0]?.message ?? "Invalid upload" }, { status: 400 });
  log.error("Upload failed", error);
  return Response.json({ error: "Upload failed" }, { status: 500 });
}

export function crossSiteResponse(): Response {
  return Response.json({ error: "Uploads only from this app" }, { status: 403 });
}
