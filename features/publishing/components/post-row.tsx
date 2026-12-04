import Link from "next/link";

import { format } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { PLATFORM_RULES } from "@/config/platforms";
import type { Post } from "@/lib/db-schema-platform";

import { postSourceLink } from "../labels";

const STAT_LABELS = [
  ["views", "views"],
  ["likes", "likes"],
  ["comments", "comments"],
  ["shares", "shares"],
  ["saves", "saves"],
] as const;

export function PostRow({ post }: { post: Post }) {
  const source = postSourceLink(post);
  const when = post.publishedAt ?? post.scheduledAt;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-neutral-800 px-4 py-3 text-sm">
      <div className="min-w-0 space-y-1">
        <p className="truncate font-medium">
          {PLATFORM_RULES[post.platform].label} · {source.href ? <Link href={source.href} className="hover:underline">{source.label}</Link> : source.label}
        </p>
        <p className="truncate text-neutral-500">{post.title || post.body.split("\n")[0]}</p>
        {post.stats && (
          <p className="text-xs text-neutral-400">
            {STAT_LABELS.filter(([key]) => post.stats?.[key] !== null && post.stats?.[key] !== undefined)
              .map(([key, label]) => `${post.stats?.[key]?.toLocaleString()} ${label}`)
              .join(" · ") || "No stats yet"}
          </p>
        )}
        {post.error && <p className={`text-xs ${post.status === "published" ? "text-amber-300" : "text-red-400"}`}>{post.error}</p>}
      </div>
      <div className="flex items-center gap-3 text-xs text-neutral-500">
        {when && <span>{format(when, "d MMM yyyy, HH:mm")}</span>}
        {post.remoteUrl && (
          <a href={post.remoteUrl} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline">
            Open
          </a>
        )}
        <Badge status={post.status} />
      </div>
    </li>
  );
}
