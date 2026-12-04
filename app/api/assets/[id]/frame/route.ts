import fs from "node:fs/promises";

import { getFramePath } from "@/features/media/frames";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const time = Number(new URL(request.url).searchParams.get("t"));
  if (!Number.isFinite(time)) return new Response("Missing time", { status: 400 });

  try {
    const framePath = await getFramePath(id, time);
    return new Response(new Uint8Array(await fs.readFile(framePath)), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
    });
  } catch {
    return new Response("Frame not available", { status: 404 });
  }
}
