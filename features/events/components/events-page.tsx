import { Suspense } from "react";

import { format } from "date-fns";
import Link from "next/link";
import { connection } from "next/server";

import { EmptyState } from "@/components/common/empty-state";
import { LoadingState } from "@/components/common/loading-state";
import { PageContainer } from "@/components/layout/page-container";
import { Section } from "@/components/layout/section";
import { CARD_LINK_CLASSES } from "@/components/ui/card";
import { ROUTES } from "@/config/routes";
import { formatDuration } from "@/lib/format";

import { pickableClips } from "../pickable";
import { listEvents, type EventSummary } from "../service";
import { EventCreateForm } from "./event-create-form";

function dateSpan({ clips }: EventSummary): string | null {
  const times = clips.map((clip) => clip.recordedAt).filter((date): date is Date => date !== null);
  if (times.length === 0) return null;
  const first = new Date(Math.min(...times.map((date) => date.getTime())));
  const last = new Date(Math.max(...times.map((date) => date.getTime())));
  return `${format(first, "d MMM yyyy, HH:mm")} - ${format(last, "HH:mm")}`;
}

async function EventsContent() {
  await connection();
  const events = listEvents();
  return (
    <div className="space-y-10">
      <Section title="Your events" description="Open an event to cut one edit from all its clips, or make a full pack of posts.">
        {events.length === 0 ? (
          <EmptyState title="No events yet" description="Group the videos from one occasion below, then let Claude cut them into one edit." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((summary) => (
              <li key={summary.event.id}>
                <Link href={ROUTES.eventDetail(summary.event.id)} className={`block space-y-1.5 p-4 ${CARD_LINK_CLASSES}`}>
                  <p className="truncate font-medium text-fg">{summary.event.name}</p>
                  <p className="text-xs text-secondary">
                    {summary.clips.length} {summary.clips.length === 1 ? "video" : "videos"} · {formatDuration(summary.totalSec)} of footage
                    {summary.readyCount < summary.clips.length && ` · ${summary.readyCount} ready`}
                  </p>
                  <p className="text-xs text-muted">
                    {dateSpan(summary) ?? "No recording times"} · {summary.editCount} {summary.editCount === 1 ? "edit" : "edits"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="New event" description="Pick every video filmed at one occasion. Studio orders them by when they were recorded.">
        <EventCreateForm clips={pickableClips(null)} />
      </Section>
    </div>
  );
}

export function EventsPage() {
  return (
    <PageContainer
      title="Events"
      description="Group the clips from one occasion. Claude picks the best moments across all of them for one edit, or a week of posts in one go."
    >
      <Suspense fallback={<LoadingState label="Loading events" />}>
        <EventsContent />
      </Suspense>
    </PageContainer>
  );
}
