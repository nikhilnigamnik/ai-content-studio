import { startUploadSchema } from "@/features/media/schema";
import { crossSiteResponse, uploadErrorResponse } from "@/features/media/upload-route";
import { startUpload } from "@/features/media/uploads";
import { isCrossSiteRequest } from "@/lib/same-origin";

export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  try {
    const input = startUploadSchema.parse(await request.json());
    return Response.json(await startUpload(input));
  } catch (error) {
    return uploadErrorResponse(error);
  }
}
