import { z } from "zod";

import { SECRET_KEYS } from "@/config/settings-fields";
import { getSecret } from "@/lib/secrets";
import { runCommand } from "@/lib/process";

import type { MusicIdResult } from "./schema";

const ACOUSTID_LOOKUP_URL = "https://api.acoustid.org/v2/lookup";
const FPCALC = process.env.FPCALC_PATH ?? "fpcalc";
const MIN_MATCH_SCORE = 0.5;

const fpcalcSchema = z.object({ duration: z.number(), fingerprint: z.string() });

const lookupSchema = z.object({
  status: z.string(),
  results: z
    .array(
      z.object({
        score: z.number(),
        recordings: z
          .array(z.object({ title: z.string().optional(), artists: z.array(z.object({ name: z.string() })).optional() }))
          .optional(),
      }),
    )
    .default([]),
});

export function parseLookup(body: unknown): MusicIdResult {
  const parsed = lookupSchema.parse(body);
  const matches = parsed.results
    .filter((result) => result.score >= MIN_MATCH_SCORE)
    .flatMap((result) =>
      (result.recordings ?? [])
        .filter((recording) => recording.title)
        .map((recording) => ({
          title: recording.title ?? "",
          artist: recording.artists?.map((artist) => artist.name).join(", ") ?? "Unknown artist",
          score: result.score,
        })),
    )
    .slice(0, 3);
  return { status: matches.length > 0 ? "matched" : "no-match", detail: null, matches };
}

// Flags recognisable commercial music in footage before it is posted or advertised
export async function identifyMusic(audioPath: string): Promise<MusicIdResult> {
  const apiKey = await getSecret(SECRET_KEYS.acoustidApiKey);
  if (!apiKey) return { status: "unavailable", detail: "Add an AcoustID API key in Settings", matches: [] };

  let fingerprint: z.infer<typeof fpcalcSchema>;
  try {
    const { stdout } = await runCommand(FPCALC, ["-json", audioPath]);
    fingerprint = fpcalcSchema.parse(JSON.parse(stdout));
  } catch {
    return { status: "unavailable", detail: "Install Chromaprint: brew install chromaprint", matches: [] };
  }

  const userKey = await getSecret(SECRET_KEYS.acoustidUserKey);
  const body = new URLSearchParams({
    client: apiKey,
    duration: String(Math.round(fingerprint.duration)),
    fingerprint: fingerprint.fingerprint,
    meta: "recordings",
  });
  const response = await fetch(ACOUSTID_LOOKUP_URL, {
    method: "POST",
    body,
    headers: userKey ? { "Acoustid-User-Key": userKey } : {},
  });
  if (!response.ok) return { status: "unavailable", detail: `AcoustID returned ${response.status}`, matches: [] };
  return parseLookup(await response.json());
}
