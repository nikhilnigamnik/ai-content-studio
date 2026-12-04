import { Suspense } from "react";

import { connection } from "next/server";

import { EmptyState } from "@/components/common/empty-state";
import { PageContainer } from "@/components/layout/page-container";
import { formatAgo } from "@/lib/format";

import { listAudit } from "../service";

const ACTOR_LABELS = { user: "You", ai: "Claude", system: "Studio" } as const;

async function ActivityList() {
  await connection();
  const entries = listAudit();
  if (entries.length === 0) return <EmptyState title="No activity yet" description="Posts, ads, messages and connection changes are listed here." />;

  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface shadow-card">
      {entries.map((entry) => (
        <li key={entry.id} className="grid gap-1 px-4 py-2.5 text-sm sm:grid-cols-[8rem_6rem_1fr]">
          <span className="text-muted">{formatAgo(entry.createdAt)}</span>
          <span className="text-secondary">{ACTOR_LABELS[entry.actor]}</span>
          <span className="min-w-0">
            <code className="text-fg">{entry.action}</code>
            {entry.target && <span className="text-muted"> · {entry.target}</span>}
            {entry.details && (
              <span className="block truncate text-xs text-muted" title={JSON.stringify(entry.details)}>
                {JSON.stringify(entry.details)}
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ActivityPage() {
  return (
    <PageContainer title="Activity" description="Every post, ad change, message campaign and credential change, newest first.">
      <Suspense fallback={<p className="text-sm text-muted">Loading activity...</p>}>
        <ActivityList />
      </Suspense>
    </PageContainer>
  );
}
