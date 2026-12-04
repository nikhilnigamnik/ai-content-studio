"use client";

import { useTransition } from "react";

import { Collapsible } from "radix-ui";

import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/format";
import type { ActionResult } from "@/types/common";

import type { ContentInsight, MusicIdResult } from "../schema";

interface InsightsPanelProps {
  insights: ContentInsight | null;
  error: string | null;
  isWorking: boolean;
  musicId?: MusicIdResult | null;
  isDefaultOpen?: boolean;
  analyse: () => Promise<ActionResult>;
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted">{title}</p>
      <ul className="list-disc space-y-0.5 pl-4 text-sm text-secondary marker:text-muted">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function musicSummary(musicId: MusicIdResult | null | undefined): string | null {
  if (!musicId) return null;
  if (musicId.status === "unavailable") return `Music check unavailable: ${musicId.detail ?? "not configured"}`;
  if (musicId.status === "no-match") return "No known commercial music detected.";
  return `Recognised music: ${musicId.matches.map((match) => `${match.title} by ${match.artist}`).join("; ")}. Check you have the rights before posting.`;
}

function statusLabel(insights: ContentInsight | null, error: string | null, isWorking: boolean): string {
  if (isWorking) return "Analysing...";
  if (error) return "Analysis failed";
  return insights ? insights.mood.join(", ") : "Not analysed";
}

export function InsightsPanel({ insights, error, isWorking, musicId, isDefaultOpen, analyse }: InsightsPanelProps) {
  const [isPending, startTransition] = useTransition();
  const music = musicSummary(musicId);

  return (
    <Collapsible.Root defaultOpen={isDefaultOpen} className="rounded-xl border border-line bg-surface shadow-card">
      <Collapsible.Trigger className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-surface-hover data-[state=open]:border-b data-[state=open]:border-line">
        <span className="text-fg">AI insights</span>
        <span className="truncate text-xs text-muted">{statusLabel(insights, error, isWorking)}</span>
      </Collapsible.Trigger>
      <Collapsible.Content className="space-y-4 p-3">
        {error && <p className="text-sm text-danger">{error}</p>}
        {insights && (
          <>
            <p className="text-sm leading-relaxed text-fg">{insights.summary}</p>
            <List title="Key moments" items={insights.keyMoments.map((moment) => `${formatDuration(moment.timeSec)} ${moment.description}`)} />
            <List title="Subjects" items={insights.subjects} />
            <List title="Best for" items={insights.bestFor} />
            <List title="Check before posting" items={insights.warnings} />
          </>
        )}
        {music && <p className="text-sm text-secondary">{music}</p>}
        <Button type="button" variant="secondary" disabled={isPending || isWorking} onClick={() => startTransition(async () => void (await analyse()))}>
          {isPending ? "Queuing..." : insights || error ? "Analyse again" : "Analyse with Claude"}
        </Button>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
