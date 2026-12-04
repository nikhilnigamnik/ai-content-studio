import { z } from "zod";

import type { PostStats } from "../types";

// Meta and Threads return insights as a list of named metrics
export const insightsSchema = z.object({
  data: z
    .array(
      z.object({
        name: z.string(),
        values: z.array(z.object({ value: z.number() })).optional(),
        total_value: z.object({ value: z.number() }).optional(),
      }),
    )
    .default([]),
});

export function metricValue(data: z.infer<typeof insightsSchema>["data"], name: string): number | null {
  const metric = data.find((item) => item.name === name);
  if (!metric) return null;
  return metric.total_value?.value ?? metric.values?.[0]?.value ?? null;
}

export function emptyStats(): PostStats {
  return { views: null, likes: null, comments: null, shares: null, saves: null, reach: null };
}
