import { getEdit } from "@/features/edit-plan/service";
import { streamFile } from "@/lib/http";

export async function GET(request: Request, { params }: RouteContext<"/api/renders/[id]">) {
  const { id } = await params;
  try {
    const { outputPath } = getEdit(id);
    if (!outputPath) return new Response("Not rendered yet", { status: 404 });
    return streamFile(request, outputPath, "video/mp4");
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
