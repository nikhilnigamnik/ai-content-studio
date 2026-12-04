import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { asc, eq } from "drizzle-orm";

import { AUDIO_EXTENSIONS } from "@/config/media";
import { DATA_PATHS } from "@/config/paths";
import { detectBeats } from "@/features/analysis/python";
import type { BeatGrid } from "@/features/analysis/types";
import { enqueueJob } from "@/features/jobs/service";
import { assertSourceAvailable } from "@/features/media/handlers";
import { listFilesRecursive } from "@/features/media/service";
import { probeMedia } from "@/features/media/probe";
import { db } from "@/lib/db";
import { musicTracks, type MusicTrack } from "@/lib/db-schema";
import { env } from "@/lib/env";
import { runCommand } from "@/lib/process";

const BEAT_ANALYSIS_SAMPLE_RATE = 22050;

export function isAudioFile(filePath: string): boolean {
  return (AUDIO_EXTENSIONS as readonly string[]).includes(path.extname(filePath).toLowerCase());
}

// Tracks are used where they are, like videos; only the path is stored
export async function addMusicFile(filePath: string): Promise<boolean> {
  const trackPath = path.resolve(filePath);
  const existing = db.select({ id: musicTracks.id }).from(musicTracks).where(eq(musicTracks.path, trackPath)).get();
  if (existing) return false;

  const [stat, probe] = await Promise.all([fs.stat(trackPath), probeMedia(trackPath)]);
  const id = randomUUID();
  db.insert(musicTracks)
    .values({
      id,
      path: trackPath,
      title: path.basename(trackPath, path.extname(trackPath)),
      sizeBytes: stat.size,
      durationSec: probe.durationSec,
    })
    .run();
  enqueueJob("beats", { trackId: id });
  return true;
}

export async function importMusicPath(target: string): Promise<number> {
  const stat = await fs.stat(target).catch(() => null);
  if (!stat) throw new Error("That path does not exist");
  const files = stat.isDirectory() ? (await listFilesRecursive(target)).filter(isAudioFile) : [target];
  if (files.length === 0 || !files.every(isAudioFile)) throw new Error("No supported audio files found at that path");

  let added = 0;
  for (const file of files) {
    if (await addMusicFile(file)) added += 1;
  }
  return added;
}

export async function scanMusicLibrary(): Promise<number> {
  await fs.mkdir(DATA_PATHS.music, { recursive: true });
  const files = (await listFilesRecursive(DATA_PATHS.music)).filter(isAudioFile);
  let added = 0;
  for (const file of files) {
    if (await addMusicFile(file)) added += 1;
  }
  return added;
}

// Edits that used the track keep working without music (the foreign key sets it to null)
export function removeMusicTrack(id: string): void {
  db.delete(musicTracks).where(eq(musicTracks.id, id)).run();
}

export function updateMusicTrack(id: string, values: Partial<Pick<MusicTrack, "beatGrid" | "analysisError">>): void {
  db.update(musicTracks)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(musicTracks.id, id))
    .run();
}

export async function handleBeats(trackId: string): Promise<void> {
  updateMusicTrack(trackId, { analysisError: null });
  await ensureBeatGrid(getMusicTrack(trackId));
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
  await assertSourceAvailable(track.path);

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
    updateMusicTrack(track.id, { beatGrid });
    return beatGrid;
  } finally {
    await fs.rm(wavPath, { force: true });
  }
}
