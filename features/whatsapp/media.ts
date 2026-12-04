import fs from "node:fs/promises";
import path from "node:path";

import { DATA_PATHS } from "@/config/paths";
import { env } from "@/lib/env";
import { runCommand } from "@/lib/process";

// WhatsApp image headers must be JPEG or PNG under 5 MB; a 1600 px JPEG stays well under
export async function jpegCopyForFile(sourcePath: string, campaignId: string): Promise<string> {
  const dir = path.join(DATA_PATHS.work, "whatsapp", campaignId);
  await fs.mkdir(dir, { recursive: true });
  const target = path.join(dir, "header.jpg");
  await runCommand(env.FFMPEG_PATH, ["-y", "-i", sourcePath, "-vf", "scale='min(1600,iw)':-2", "-q:v", "3", target]);
  return target;
}
