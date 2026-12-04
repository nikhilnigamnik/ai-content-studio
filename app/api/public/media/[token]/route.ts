import path from "node:path";

import { resolvePublicMediaToken } from "@/features/publishing/public-media";
import { streamFile } from "@/lib/http";

const CONTENT_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export async function GET(request: Request, { params }: RouteContext<"/api/public/media/[token]">) {
  const { token } = await params;
  const filePath = await resolvePublicMediaToken(token);
  if (!filePath) return new Response("Not found", { status: 404 });
  return streamFile(request, filePath, CONTENT_TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream");
}
