import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import { Readable } from "node:stream";

function toWebStream(filePath: string, start: number, end: number): ReadableStream {
  return Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream;
}

// Range support lets <video> and <audio> seek without downloading the whole file
export async function streamFile(request: Request, filePath: string, contentType: string): Promise<Response> {
  const stat = await fs.stat(filePath).catch(() => null);
  if (!stat) return new Response("File missing", { status: 404 });

  const headers = { "Content-Type": contentType, "Accept-Ranges": "bytes" };
  const range = request.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (!range) {
    return new Response(toWebStream(filePath, 0, stat.size - 1), {
      headers: { ...headers, "Content-Length": String(stat.size) },
    });
  }

  const start = range[1] ? Number(range[1]) : 0;
  const end = range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
  if (start > end || start >= stat.size) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
  }
  return new Response(toWebStream(filePath, start, end), {
    status: 206,
    headers: {
      ...headers,
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
    },
  });
}
