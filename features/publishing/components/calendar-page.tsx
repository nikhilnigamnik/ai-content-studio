import { Suspense } from "react";

import Link from "next/link";
import { connection } from "next/server";

import { addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isValid, parse, startOfMonth, startOfWeek } from "date-fns";

import { PageContainer } from "@/components/layout/page-container";
import { PLATFORM_RULES } from "@/config/platforms";
import { ROUTES } from "@/config/routes";

import { postSourceLink } from "../labels";
import { listPostsBetween } from "../service";

const MONTH_PARAM = "yyyy-MM";
const STATUS_DOTS: Record<string, string> = {
  draft: "bg-neutral-500",
  scheduled: "bg-sky-400",
  publishing: "bg-amber-400",
  published: "bg-emerald-400",
  failed: "bg-red-400",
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
  const navLink = (offset: number, label: string) => (
    <Link href={`${ROUTES.calendar}?month=${format(addMonths(current, offset), MONTH_PARAM)}`} className="rounded-md border border-neutral-700 px-3 py-1 text-sm hover:bg-neutral-800">
      {label}
    </Link>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        {navLink(-1, "Previous")}
        <h2 className="min-w-40 text-center font-medium">{format(current, "MMMM yyyy")}</h2>
        {navLink(1, "Next")}
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-neutral-800 bg-neutral-800 text-xs">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <div key={day} className="bg-neutral-950 px-2 py-1 text-neutral-500">
            {day}
          </div>
        ))}
        {days.map((day) => (
          <div key={day.toISOString()} className={`min-h-28 space-y-1 bg-neutral-950 p-2 ${isSameMonth(day, current) ? "" : "opacity-40"}`}>
            <p className={isSameDay(day, new Date()) ? "font-semibold text-white" : "text-neutral-500"}>{format(day, "d")}</p>
            {posts
              .filter((post) => post.scheduledAt && isSameDay(post.scheduledAt, day))
              .map((post) => {
                const source = postSourceLink(post);
                const content = (
                  <span className="flex items-center gap-1.5 truncate">
                    <span className={`size-1.5 shrink-0 rounded-full ${STATUS_DOTS[post.status]}`} />
                    {post.scheduledAt && format(post.scheduledAt, "HH:mm")} {PLATFORM_RULES[post.platform].label}
                  </span>
                );
                return source.href ? (
                  <Link key={post.id} href={source.href} title={source.label} className="block rounded bg-neutral-900 px-1.5 py-1 hover:bg-neutral-800">
                    {content}
                  </Link>
                ) : (
                  <div key={post.id} className="rounded bg-neutral-900 px-1.5 py-1">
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
    <PageContainer title="Content calendar" description="Scheduled and published posts by day.">
      <Suspense fallback={<p className="text-sm text-neutral-500">Loading calendar...</p>}>
        <CalendarGrid searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
