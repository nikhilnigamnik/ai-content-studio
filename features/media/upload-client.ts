import { z } from "zod";

import { UPLOAD_CHUNK_BYTES } from "@/config/media";
import { ROUTES } from "@/config/routes";

const CHUNK_RETRIES = 3;
const RETRY_DELAY_MS = 1500;

const uploadStateSchema = z.object({
  uploadId: z.string(),
  receivedBytes: z.number(),
  size: z.number(),
  assetId: z.string().nullable(),
});

const errorSchema = z.object({ error: z.string() });

type UploadState = z.infer<typeof uploadStateSchema>;

export interface UploadOptions {
  shouldStop: () => boolean;
  onProgress: (receivedBytes: number) => void;
}

export interface UploadOutcome {
  uploadId: string;
  isDone: boolean;
}

async function readState(response: Response): Promise<UploadState> {
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = errorSchema.safeParse(body);
    throw new Error(parsed.success ? parsed.data.error : `Upload failed (${response.status})`);
  }
  return uploadStateSchema.parse(body);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Network drops are retried; a refusal from the server (disk full, bad file) is not
async function sendChunk(uploadId: string, offset: number, chunk: Blob): Promise<UploadState> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(ROUTES.upload(uploadId, offset), {
        method: "PUT",
        headers: { "Content-Type": "application/octet-stream" },
        body: chunk,
      });
      return await readState(response);
    } catch (error) {
      const isNetworkError = error instanceof TypeError;
      if (!isNetworkError || attempt >= CHUNK_RETRIES) throw error;
      await wait(RETRY_DELAY_MS * attempt);
    }
  }
}

export async function uploadFile(file: File, options: UploadOptions): Promise<UploadOutcome> {
  const start = await readState(
    await fetch(ROUTES.uploads, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: file.name, size: file.size, lastModified: file.lastModified }),
    }),
  );
  let state = start;
  options.onProgress(state.receivedBytes);
  while (state.receivedBytes < file.size) {
    if (options.shouldStop()) return { uploadId: state.uploadId, isDone: false };
    const end = Math.min(file.size, state.receivedBytes + UPLOAD_CHUNK_BYTES);
    state = await sendChunk(state.uploadId, state.receivedBytes, file.slice(state.receivedBytes, end));
    options.onProgress(state.receivedBytes);
  }
  return { uploadId: state.uploadId, isDone: true };
}

export async function cancelUpload(uploadId: string): Promise<void> {
  await fetch(ROUTES.upload(uploadId), { method: "DELETE" });
}
