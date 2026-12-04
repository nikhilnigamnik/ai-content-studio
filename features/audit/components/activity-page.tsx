import { Suspense } from "react";

import { connection } from "next/server";

import { format } from "date-fns";

import { LoadingState } from "@/components/common/loading-state";
import { EmptyState } from "@/components/common/empty-state";
import { PageContainer } from "@/components/layout/page-container";
import { AUDIT_ACTION_LABELS } from "@/config/audit";
import { formatAgo } from "@/lib/format";

import { listAudit } from "../service";

const ACTOR_LABELS = { user: "You", ai: "Claude", system: "Studio" } as const;
const ACTOR_CLASSES = {
  user: "bg-surface-hover text-secondary",
  ai: "bg-accent-soft text-accent",
  system: "bg-subtle text-muted ring-1 ring-line",
} as const;

function describeDetails(details: Record<string, unknown>): string {
  return Object.entries(details)
    .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join(" · ");
}

async function ActivityList() {
  await connection();
  const entries = listAudit();
  if (entries.length === 0) return <EmptyState title="No activity yet" description="Posts, ads, messages and connection changes are listed here." />;

  const days = new Map<string, typeof entries>();
  for (const entry of entries) {
    const day = format(entry.createdAt, "EEEE d MMMM yyyy");
    days.set(day, [...(days.get(day) ?? []), entry]);
  }

  return (
    <div className="space-y-8">
      {[...days.entries()].map(([day, dayEntries]) => (
        <section key={day} className="space-y-2">
          <h2 className="text-xs font-medium text-muted">{day}</h2>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface shadow-card">
            {dayEntries.map((entry) => (
              <li key={entry.id} className="flex items-start gap-4 px-4 py-3 text-sm">
                <span className="w-12 shrink-0 pt-0.5 text-xs text-muted tabular-nums" title={formatAgo(entry.createdAt)}>
                  {format(entry.createdAt, "HH:mm")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-fg">{AUDIT_ACTION_LABELS[entry.action] ?? entry.action}</p>
                  {entry.target && <p className="truncate font-mono text-xs text-muted">{entry.target}</p>}
                  {entry.details && (
                    <p className="truncate text-xs text-secondary" title={describeDetails(entry.details)}>
                      {describeDetails(entry.details)}
                    </p>
                  )}
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${ACTOR_CLASSES[entry.actor]}`}>
                  {ACTOR_LABELS[entry.actor]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function ActivityPage() {
  return (
    <PageContainer title="Activity" description="Every post, ad change, message campaign and credential change, newest first.">
      <Suspense fallback={<LoadingState label="Loading activity" />}>
        <ActivityList />
      </Suspense>
    </PageContainer>
  );
}
