import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { asc, eq } from "drizzle-orm";

import { AUDIO_EXTENSIONS } from "@/config/media";
import { DATA_PATHS } from "@/config/paths";
import { detectBeats } from "@/features/analysis/python";
import type { BeatGrid } from "@/features/analysis/types";
import { listFilesRecursive } from "@/features/media/service";
import { probeMedia } from "@/features/media/probe";
import { db } from "@/lib/db";
import { musicTracks, type MusicTrack } from "@/lib/db-schema";
import { env } from "@/lib/env";
import { runCommand } from "@/lib/process";

const BEAT_ANALYSIS_SAMPLE_RATE = 22050;

function isAudioFile(filePath: string): boolean {
  return (AUDIO_EXTENSIONS as readonly string[]).includes(path.extname(filePath).toLowerCase());
}

export async function scanMusicLibrary(): Promise<number> {
  await fs.mkdir(DATA_PATHS.music, { recursive: true });
  const files = (await listFilesRecursive(DATA_PATHS.music)).filter(isAudioFile);
  let added = 0;

  for (const file of files) {
    const existing = db.select().from(musicTracks).where(eq(musicTracks.path, file)).get();
    if (existing) continue;
    const [stat, probe] = await Promise.all([fs.stat(file), probeMedia(file)]);
    db.insert(musicTracks)
      .values({
        id: randomUUID(),
        path: file,
        title: path.basename(file, path.extname(file)),
        sizeBytes: stat.size,
        durationSec: probe.durationSec,
      })
      .run();
    added += 1;
  }
  return added;
}

export function listMusicTracks(): MusicTrack[] {
  return db.select().from(musicTracks).orderBy(asc(musicTracks.title)).all();
}

export function getMusicTrack(id: string): MusicTrack {
  const track = db.select().from(musicTracks).where(eq(musicTracks.id, id)).get();
  if (!track) throw new Error(`Music track ${id} not found`);
  return track;
}

export async function ensureBeatGrid(track: MusicTrack): Promise<BeatGrid> {
  if (track.beatGrid) return track.beatGrid;

  const workDir = path.join(DATA_PATHS.work, "music");
  await fs.mkdir(workDir, { recursive: true });
  // Decode to wav first: the Python audio loader cannot read every format (m4a, aac)
  const wavPath = path.join(workDir, `${track.id}.wav`);
  await runCommand(env.FFMPEG_PATH, [
    "-hide_banner",
    "-y",
    "-i",
    track.path,
    "-ac",
    "1",
    "-ar",
    String(BEAT_ANALYSIS_SAMPLE_RATE),
    wavPath,
  ]);

  try {
    const beatGrid = await detectBeats(wavPath);
    db.update(musicTracks)
      .set({ beatGrid, updatedAt: new Date() })
      .where(eq(musicTracks.id, track.id))
      .run();
    return beatGrid;
  } finally {
    await fs.rm(wavPath, { force: true });
  }
}
