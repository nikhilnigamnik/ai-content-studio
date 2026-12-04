import path from "node:path";

import { z } from "zod";

import { DEFAULT_WHISPER_MODEL } from "@/config/ai";

const envSchema = z.object({
  STUDIO_DATA_DIR: z.string().default("./data"),
  WHISPER_MODEL: z.string().default(DEFAULT_WHISPER_MODEL),
  FFMPEG_PATH: z.string().default("ffmpeg"),
  FFPROBE_PATH: z.string().default("ffprobe"),
  UV_PATH: z.string().default("uv"),
});

const parsed = envSchema.parse(process.env);

export const env = {
  ...parsed,
  STUDIO_DATA_DIR: path.resolve(parsed.STUDIO_DATA_DIR),
};
