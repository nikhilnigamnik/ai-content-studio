import path from "node:path";

import { z } from "zod";

import { SOCIAL_IMAGE_FORMATS, type SocialImageFormatId } from "@/config/images";
import { exportSocialFormat } from "@/features/images/editor";
import { getImage } from "@/features/images/service";
import { streamFile } from "@/lib/http";

const querySchema = z.object({
  format: z.enum(Object.keys(SOCIAL_IMAGE_FORMATS) as [SocialImageFormatId, ...SocialImageFormatId[]]),
  fit: z.enum(["crop", "blur"]).default("crop"),
});

export async function GET(request: Request, { params }: RouteContext<"/api/images/[id]/export">) {
  const { id } = await params;
  const query = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return new Response("Unknown format", { status: 400 });
  try {
    const image = getImage(id);
    const output = await exportSocialFormat(id, query.data.format, query.data.fit);
    const response = await streamFile(request, output, "image/jpeg");
    const fileName = `${image.title.replace(/[^\w-]+/g, "-")}-${query.data.format}${path.extname(output)}`;
    response.headers.set("Content-Disposition", `attachment; filename="${fileName}"`);
    return response;
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
