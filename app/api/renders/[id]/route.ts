import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import { Readable } from "node:stream";

import { getEdit } from "@/features/edit-plan/service";

function toWebStream(start: number, end: number, filePath: string): ReadableStream {
  return Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let outputPath: string | null;
  try {
    outputPath = getEdit(id).outputPath;
  } catch {
    return new Response("Not found", { status: 404 });
  }
  if (!outputPath) return new Response("Not rendered yet", { status: 404 });

  const stat = await fs.stat(outputPath).catch(() => null);
  if (!stat) return new Response("Render file missing", { status: 404 });

  const headers = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes" };
  const range = request.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (!range) {
    return new Response(toWebStream(0, stat.size - 1, outputPath), {
      headers: { ...headers, "Content-Length": String(stat.size) },
    });
  }

  const start = range[1] ? Number(range[1]) : 0;
  const end = range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
  if (start > end || start >= stat.size) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
  }
  return new Response(toWebStream(start, end, outputPath), {
    status: 206,
    headers: {
      ...headers,
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
    },
  });
}
