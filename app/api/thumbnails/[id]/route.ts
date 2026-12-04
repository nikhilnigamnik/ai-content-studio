import { getThumbnail } from "@/features/thumbnails/service";
import { streamFile } from "@/lib/http";

export async function GET(request: Request, { params }: RouteContext<"/api/thumbnails/[id]">) {
  const { id } = await params;
  try {
    return await streamFile(request, getThumbnail(id).path, "image/jpeg");
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
