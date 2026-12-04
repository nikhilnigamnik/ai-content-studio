import { z } from "zod";

import { VIDEO_EXTENSIONS } from "@/config/media";

export const UPLOAD_ID_PATTERN = /^[a-f0-9]{32}$/;

const MAX_FILE_NAME_LENGTH = 200;

export const startUploadSchema = z.object({
  fileName: z
    .string()
    .min(1)
    .max(MAX_FILE_NAME_LENGTH)
    .refine((name) => VIDEO_EXTENSIONS.some((extension) => name.toLowerCase().endsWith(extension)), {
      message: `Only video files can be uploaded (${VIDEO_EXTENSIONS.join(", ")})`,
    }),
  size: z.number().int().positive(),
  lastModified: z.number().int().nonnegative(),
});

export const uploadMetaSchema = startUploadSchema.extend({ uploadId: z.string().regex(UPLOAD_ID_PATTERN) });

export type StartUploadInput = z.infer<typeof startUploadSchema>;
export type UploadMeta = z.infer<typeof uploadMetaSchema>;
