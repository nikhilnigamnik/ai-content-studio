import { UPLOAD_CHUNK_BYTES } from "@/config/media";
import { crossSiteResponse, uploadErrorResponse } from "@/features/media/upload-route";
import { appendChunk, cancelUpload } from "@/features/media/uploads";
import { isCrossSiteRequest } from "@/lib/same-origin";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: Request, { params }: RouteContext) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const { id } = await params;
  const offset = Number(new URL(request.url).searchParams.get("offset"));
  if (!Number.isSafeInteger(offset) || offset < 0) return Response.json({ error: "Missing offset" }, { status: 400 });
  try {
    const chunk = new Uint8Array(await request.arrayBuffer());
    if (chunk.byteLength === 0 || chunk.byteLength > UPLOAD_CHUNK_BYTES) {
      return Response.json({ error: "Chunk size out of range" }, { status: 400 });
    }
    return Response.json(await appendChunk(id, offset, chunk));
  } catch (error) {
    return uploadErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const { id } = await params;
  try {
    await cancelUpload(id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return uploadErrorResponse(error);
  }
}
