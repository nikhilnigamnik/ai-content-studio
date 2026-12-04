"use client";

import { useTransition } from "react";

import { Collapsible } from "radix-ui";

import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/format";

import { reanalyseAction } from "../actions";
import type { ContentInsight, MusicIdResult } from "../schema";

interface InsightsPanelProps {
  assetId: string;
  insights: ContentInsight | null;
  musicId: MusicIdResult | null;
  error: string | null;
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-medium text-neutral-400">{title}</p>
      <ul className="list-disc pl-4 text-xs text-neutral-300">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function musicSummary(musicId: MusicIdResult | null): string | null {
  if (!musicId) return null;
  if (musicId.status === "unavailable") return `Music check unavailable: ${musicId.detail ?? "not configured"}`;
  if (musicId.status === "no-match") return "No known commercial music detected.";
  return `Recognised music: ${musicId.matches.map((match) => `${match.title} by ${match.artist}`).join("; ")}. Check you have the rights before posting.`;
}

export function InsightsPanel({ assetId, insights, musicId, error }: InsightsPanelProps) {
  const [isPending, startTransition] = useTransition();
  const music = musicSummary(musicId);
  const label = insights ? "AI insights" : error ? "AI insights failed" : "AI insights (working...)";

  return (
    <Collapsible.Root className="rounded-md border border-neutral-800">
      <Collapsible.Trigger className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-neutral-300 hover:bg-neutral-900 data-[state=open]:border-b data-[state=open]:border-neutral-800">
        <span>{label}</span>
        <span className="text-neutral-600">{insights ? insights.mood.join(" · ") : ""}</span>
      </Collapsible.Trigger>
      <Collapsible.Content className="space-y-3 p-3">
        {error && <p className="text-xs text-red-400">{error}</p>}
        {insights && (
          <>
            <p className="text-sm text-neutral-300">{insights.summary}</p>
            <List
              title="Key moments"
              items={insights.keyMoments.map((moment) => `${formatDuration(moment.timeSec)} ${moment.description}`)}
            />
            <List title="Subjects" items={insights.subjects} />
            <List title="Best for" items={insights.bestFor} />
            <List title="Check before posting" items={insights.warnings} />
          </>
        )}
        {music && <p className="text-xs text-neutral-400">{music}</p>}
        <Button type="button" variant="secondary" disabled={isPending} onClick={() => startTransition(async () => void (await reanalyseAction(assetId)))}>
          {isPending ? "Queuing..." : "Analyse again"}
        </Button>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
