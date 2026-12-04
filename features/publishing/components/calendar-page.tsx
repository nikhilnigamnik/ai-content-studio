import { Suspense } from "react";

import Link from "next/link";
import { connection } from "next/server";

import { ChevronLeftIcon, ChevronRightIcon } from "@radix-ui/react-icons";
import { addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isValid, parse, startOfMonth, startOfWeek } from "date-fns";

import { LoadingState } from "@/components/common/loading-state";
import { PageContainer } from "@/components/layout/page-container";
import { PLATFORM_RULES } from "@/config/platforms";
import { buttonClasses } from "@/components/ui/button";
import { CARD_CLASSES } from "@/components/ui/card";
import { ROUTES } from "@/config/routes";

import { postSourceLink } from "../labels";
import { listPostsBetween } from "../service";

const MONTH_PARAM = "yyyy-MM";
const STATUS_DOTS: Record<string, string> = {
  draft: "bg-idle",
  scheduled: "bg-accent",
  publishing: "bg-warning",
  published: "bg-success",
  failed: "bg-danger",
};

interface CalendarPageProps {
  searchParams: Promise<{ month?: string }>;
}

async function CalendarGrid({ searchParams }: CalendarPageProps) {
  await connection();
  const { month } = await searchParams;
  const parsed = month ? parse(month, MONTH_PARAM, new Date()) : new Date();
  const current = isValid(parsed) ? parsed : new Date();
  const gridStart = startOfWeek(startOfMonth(current), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(current), { weekStartsOn: 1 });
  const posts = listPostsBetween(gridStart, addDays(gridEnd, 1));
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const monthHref = (date: Date) => `${ROUTES.calendar}?month=${format(date, MONTH_PARAM)}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight">{format(current, "MMMM yyyy")}</h2>
        <div className="flex items-center gap-1.5">
          <Link href={monthHref(new Date())} className={buttonClasses("secondary")}>
            Today
          </Link>
          <Link href={monthHref(addMonths(current, -1))} aria-label="Previous month" className={`${buttonClasses("secondary")} w-8 px-0`}>
            <ChevronLeftIcon className="size-4" />
          </Link>
          <Link href={monthHref(addMonths(current, 1))} aria-label="Next month" className={`${buttonClasses("secondary")} w-8 px-0`}>
            <ChevronRightIcon className="size-4" />
          </Link>
        </div>
      </div>
      <div className={`grid grid-cols-7 gap-px overflow-hidden bg-line text-xs ${CARD_CLASSES}`}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <div key={day} className="bg-subtle px-2.5 py-2 font-medium text-muted">
            {day}
          </div>
        ))}
        {days.map((day) => (
          <div key={day.toISOString()} className={`min-h-28 space-y-1 p-2 ${isSameMonth(day, current) ? "bg-surface" : "bg-subtle text-idle"}`}>
            <p
              className={`flex size-6 items-center justify-center rounded-full ${isSameDay(day, new Date()) ? "bg-accent font-semibold text-accent-fg" : "text-muted"}`}
            >
              {format(day, "d")}
            </p>
            {posts
              .filter((post) => post.scheduledAt && isSameDay(post.scheduledAt, day))
              .map((post) => {
                const source = postSourceLink(post);
                const content = (
                  <span className="flex items-center gap-1.5 truncate">
                    <span className={`size-1.5 shrink-0 rounded-full ${STATUS_DOTS[post.status]}`} />
                    {post.scheduledAt && format(post.scheduledAt, "HH:mm")} {PLATFORM_RULES[post.platform].label}
                    {post.status === "draft" && " (proposed)"}
                  </span>
                );
                return source.href ? (
                  <Link key={post.id} href={source.href} title={source.label} className="block rounded-md border border-line bg-surface px-1.5 py-1 text-secondary shadow-xs hover:border-line-strong hover:text-fg">
                    {content}
                  </Link>
                ) : (
                  <div key={post.id} className="rounded-md border border-line bg-surface px-1.5 py-1 text-secondary shadow-xs">
                    {content}
                  </div>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CalendarPage({ searchParams }: CalendarPageProps) {
  return (
    <PageContainer title="Content calendar" description="Scheduled, published and proposed posts by day. Proposed drafts only go out once you approve them.">
      <Suspense fallback={<LoadingState label="Loading calendar" />}>
        <CalendarGrid searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
