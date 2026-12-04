import { Suspense } from "react";

import Link from "next/link";
import { connection } from "next/server";

import { ActionButton } from "@/components/common/action-button";
import { AutoRefresh } from "@/components/common/auto-refresh";
import { PageContainer } from "@/components/layout/page-container";
import { Section } from "@/components/layout/section";
import { ROUTES } from "@/config/routes";
import { formatAgo } from "@/lib/format";
import type { Post } from "@/lib/db-schema-platform";

import { performanceReportAction, refreshStatsAction } from "../actions";
import { listPosts } from "../service";
import { getPerformanceReport } from "../stats";
import { PostRow } from "./post-row";

function PostList({ posts, empty }: { posts: Post[]; empty: string }) {
  if (posts.length === 0) return <p className="text-sm text-neutral-500">{empty}</p>;
  return (
    <ul className="space-y-2">
      {posts.map((post) => (
        <PostRow key={post.id} post={post} />
      ))}
    </ul>
  );
}

function ReportList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-xs font-semibold text-neutral-400 uppercase">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-300">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

async function PublishQueue() {
  await connection();
  const posts = listPosts();
  const queue = posts.filter((post) => post.status === "scheduled" || post.status === "publishing");
  const report = getPerformanceReport();
  return (
    <div className="space-y-10">
      <AutoRefresh isActive={posts.some((post) => post.status === "publishing")} />
      <Section title="Queue">
        <PostList posts={queue} empty="Nothing scheduled. Write posts from a finished edit or an image." />
      </Section>
      <Section title="Needs attention">
        <PostList posts={posts.filter((post) => post.status === "failed")} empty="No failed posts." />
      </Section>
      <Section title="Drafts">
        <PostList posts={posts.filter((post) => post.status === "draft")} empty="No drafts." />
      </Section>
      <Section
        title="Published"
        actions={<ActionButton label="Refresh stats" action={refreshStatsAction} successMessage="Queued" />}
      >
        <PostList posts={posts.filter((post) => post.status === "published")} empty="Nothing published yet." />
      </Section>
      <Section title="Performance" actions={<ActionButton label="Analyse with Claude" action={performanceReportAction} successMessage="Queued. Refresh in a minute." />}>
        {report ? (
          <div className="space-y-4 rounded-lg border border-neutral-800 p-5">
            <p className="font-medium">{report.headline}</p>
            <ReportList title="What worked" items={report.whatWorked} />
            <ReportList title="What did not" items={report.whatDidNot} />
            <ReportList title="Next" items={report.nextSteps} />
            <p className="text-sm text-neutral-400">{report.bestTimes}</p>
            <p className="text-xs text-neutral-600">Written {formatAgo(new Date(report.createdAt))}</p>
          </div>
        ) : (
          <p className="text-sm text-neutral-500">After a few posts have stats, Claude can compare them and suggest what to post next.</p>
        )}
      </Section>
    </div>
  );
}

export function PublishPage() {
  return (
    <PageContainer
      title="Publishing"
      description="Everything queued, posted and drafted across YouTube, Instagram, LinkedIn and Threads."
      actions={
        <Link href={ROUTES.calendar} className="rounded-md border border-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-800">
          Calendar
        </Link>
      }
    >
      <Suspense fallback={<p className="text-sm text-neutral-500">Loading posts...</p>}>
        <PublishQueue />
      </Suspense>
    </PageContainer>
  );
}
