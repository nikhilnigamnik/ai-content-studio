import path from "node:path";

import { sql } from "drizzle-orm";

import { DATA_PATHS } from "@/config/paths";
import { db } from "@/lib/db";
import { edits, mediaAssets, musicTracks } from "@/lib/db-schema";

// Usage, after copying the data folder and pointing STUDIO_DATA_DIR at the copy:
//   pnpm data:relocate /old/path/to/data
// Rewrites every stored path inside the old folder (inbox footage, music, proxies, renders) to the new one.
const oldRoot = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (!oldRoot) {
  console.error("Pass the old data folder, for example: pnpm data:relocate ./data");
  process.exit(1);
}

const newRoot = DATA_PATHS.root;
if (oldRoot === newRoot) {
  console.error(`STUDIO_DATA_DIR still points at ${oldRoot}. Set it to the new folder in .env.local first.`);
  process.exit(1);
}

const oldPrefix = `${oldRoot}${path.sep}`;
const newPrefix = `${newRoot}${path.sep}`;

function rewrite(column: ReturnType<typeof sql.raw>) {
  return sql`CASE WHEN substr(${column}, 1, ${oldPrefix.length}) = ${oldPrefix}
    THEN ${newPrefix} || substr(${column}, ${oldPrefix.length + 1}) ELSE ${column} END`;
}

const assets = db
  .update(mediaAssets)
  .set({
    sourcePath: rewrite(sql.raw("source_path")),
    proxyPath: rewrite(sql.raw("proxy_path")),
    audioPath: rewrite(sql.raw("audio_path")),
    // Keyframe paths are stored inside the analysis JSON
    analysis: sql`replace(analysis, ${oldPrefix}, ${newPrefix})`,
  })
  .run();
const tracks = db.update(musicTracks).set({ path: rewrite(sql.raw("path")) }).run();
const renders = db.update(edits).set({ outputPath: rewrite(sql.raw("output_path")) }).run();

console.log(
  `Checked ${assets.changes} video(s), ${tracks.changes} track(s) and ${renders.changes} edit(s): ${oldRoot} -> ${newRoot}`,
);
