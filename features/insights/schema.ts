import { z } from "zod";

export const contentInsightSchema = z.object({
  summary: z.string().describe("Two or three sentences on what the footage shows"),
  mood: z.array(z.string()).describe("Three to five mood words, e.g. euphoric, intimate"),
  subjects: z.array(z.string()).describe("People, places, products and moments visible or mentioned"),
  keyMoments: z
    .array(z.object({ timeSec: z.number(), description: z.string() }))
    .describe("The strongest moments, with source timestamps in seconds"),
  bestFor: z.array(z.string()).describe("Which platforms and formats this suits, and why, one line each"),
  warnings: z
    .array(z.string())
    .describe("Anything to check before posting: third-party logos or music, children, private screens, poor audio"),
});

export type ContentInsight = z.infer<typeof contentInsightSchema>;

export interface MusicMatch {
  title: string;
  artist: string;
  score: number;
}

export interface MusicIdResult {
  status: "matched" | "no-match" | "unavailable";
  detail: string | null;
  matches: MusicMatch[];
}
