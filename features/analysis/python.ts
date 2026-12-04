import path from "node:path";

import { z } from "zod";

import { PYTHON_PROJECT_DIR } from "@/config/paths";
import { env } from "@/lib/env";
import { runCommand } from "@/lib/process";

import type { BeatGrid, Transcript } from "./types";

const wordSchema = z.object({ word: z.string(), start: z.number(), end: z.number() });

const transcriptSchema = z.object({
  language: z.string().nullable(),
  segments: z.array(
    z.object({
      start: z.number(),
      end: z.number(),
      text: z.string(),
      words: z.array(wordSchema),
    }),
  ),
});

const beatGridSchema = z.object({ bpm: z.number(), beats: z.array(z.number()) });

async function runPythonScript(script: string, args: string[]): Promise<unknown> {
  const { stdout } = await runCommand(
    env.UV_PATH,
    ["run", "--project", PYTHON_PROJECT_DIR, "python", path.join(PYTHON_PROJECT_DIR, script), ...args],
    { env: { ...process.env, PYTHONUNBUFFERED: "1" } },
  );
  return JSON.parse(stdout);
}

export async function transcribeAudio(audioPath: string): Promise<Transcript> {
  return transcriptSchema.parse(
    await runPythonScript("transcribe.py", [audioPath, "--model", env.WHISPER_MODEL]),
  );
}

export async function detectBeats(audioPath: string): Promise<BeatGrid> {
  return beatGridSchema.parse(await runPythonScript("beats.py", [audioPath]));
}
