import { currentVersion, getImage } from "@/features/images/service";
import { streamFile } from "@/lib/http";

export async function GET(request: Request, { params }: RouteContext<"/api/images/[id]">) {
  const { id } = await params;
  try {
    const image = getImage(id);
    const versionId = new URL(request.url).searchParams.get("version");
    const version = image.versions.find((item) => item.id === versionId) ?? currentVersion(image);
    return await streamFile(request, version.path, "image/png");
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
