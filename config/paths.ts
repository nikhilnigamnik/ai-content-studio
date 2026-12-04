import path from "node:path";

import { env } from "@/lib/env";

const root = env.STUDIO_DATA_DIR;

export const DATA_PATHS = {
  root,
  database: path.join(root, "studio.db"),
  inbox: path.join(root, "inbox"),
  // Partial uploads; finished ones move to `uploaded`, which Studio owns and the inbox scan skips
  uploads: path.join(root, "uploads"),
  uploaded: path.join(root, "uploaded"),
  proxies: path.join(root, "proxies"),
  audio: path.join(root, "audio"),
  keyframes: path.join(root, "keyframes"),
  music: path.join(root, "music"),
  luts: path.join(root, "luts"),
  renders: path.join(root, "renders"),
  work: path.join(root, "work"),
  images: path.join(root, "images"),
  thumbnails: path.join(root, "thumbnails"),
  backups: path.join(root, "backups"),
} as const;

export const PYTHON_PROJECT_DIR = path.resolve("python");
export const MIGRATIONS_DIR = path.resolve("drizzle");
