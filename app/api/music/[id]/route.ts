import path from "node:path";

import { getMusicTrack } from "@/features/music/service";
import { streamFile } from "@/lib/http";

const AUDIO_CONTENT_TYPES: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
  ".aiff": "audio/aiff",
};

export async function GET(request: Request, { params }: RouteContext<"/api/music/[id]">) {
  const { id } = await params;
  try {
    const track = getMusicTrack(id);
    const contentType = AUDIO_CONTENT_TYPES[path.extname(track.path).toLowerCase()] ?? "application/octet-stream";
    return streamFile(request, track.path, contentType);
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
