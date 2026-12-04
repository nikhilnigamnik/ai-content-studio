import { Suspense } from "react";

import { connection } from "next/server";

import { PageContainer } from "@/components/layout/page-container";
import { formatAgo } from "@/lib/format";

import { listAudit } from "../service";

const ACTOR_LABELS = { user: "You", ai: "Claude", system: "Studio" } as const;

async function ActivityList() {
  await connection();
  const entries = listAudit();
  if (entries.length === 0) return <p className="text-sm text-neutral-500">Nothing yet.</p>;

  return (
    <ul className="divide-y divide-neutral-900 rounded-lg border border-neutral-800">
      {entries.map((entry) => (
        <li key={entry.id} className="grid gap-1 px-4 py-2.5 text-sm sm:grid-cols-[8rem_6rem_1fr]">
          <span className="text-neutral-500">{formatAgo(entry.createdAt)}</span>
          <span className="text-neutral-400">{ACTOR_LABELS[entry.actor]}</span>
          <span className="min-w-0">
            <code className="text-neutral-200">{entry.action}</code>
            {entry.target && <span className="text-neutral-500"> · {entry.target}</span>}
            {entry.details && (
              <span className="block truncate text-xs text-neutral-600" title={JSON.stringify(entry.details)}>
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
      <Suspense fallback={<p className="text-sm text-neutral-500">Loading activity...</p>}>
        <ActivityList />
      </Suspense>
    </PageContainer>
  );
}
