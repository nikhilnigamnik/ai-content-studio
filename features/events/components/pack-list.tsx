import { format } from "date-fns";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { EXPORT_FORMATS } from "@/config/export-formats";
import { PLATFORM_RULES } from "@/config/platforms";
import { ROUTES } from "@/config/routes";
import type { EventPack } from "@/lib/db-schema";
import { formatAgo } from "@/lib/format";

import type { PackItem, PackItemStage } from "../pack";

const STAGE_LABELS: Record<PackItemStage, string> = {
  planning: "planning",
  rendering: "rendering",
  preparing: "writing posts",
  ready: "ready",
  failed: "failed",
};

interface PackListProps {
  packs: { pack: EventPack; items: PackItem[]; presetLabel: string }[];
}

export function PackList({ packs }: PackListProps) {
  if (packs.length === 0) return null;
  return (
    <ul className="space-y-4">
      {packs.map(({ pack, items, presetLabel }) => {
        const readyCount = items.filter((item) => item.stage === "ready").length;
        return (
          <li key={pack.id} className="space-y-3 rounded-xl border border-line bg-surface p-4 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-fg">
                {presetLabel} pack · {readyCount} of {items.length} ready for review
              </p>
              <p className="text-xs text-muted">
                Started {formatAgo(pack.createdAt)} · first post {format(pack.startDate, "EEE d MMM")}
              </p>
            </div>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {items.map((item) => (
                <li key={item.edit.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5">
                  <Link href={ROUTES.editDetail(item.edit.id)} className="w-48 shrink-0 truncate text-sm font-medium text-fg hover:text-accent">
                    {EXPORT_FORMATS[item.formatId]?.label ?? item.formatId}
                  </Link>
                  <Badge status={STAGE_LABELS[item.stage]} />
                  {item.progress !== null && <ProgressBar value={item.progress} label={`Render of ${item.formatId}`} className="w-32" />}
                  <span className="min-w-0 flex-1 truncate text-xs text-secondary">
                    {item.posts.length > 0
                      ? item.posts
                          .map((post) => `${PLATFORM_RULES[post.platform].label} ${post.status}${post.scheduledAt ? ` for ${format(post.scheduledAt, "EEE d MMM, HH:mm")}` : ""}`)
                          .join(" · ")
                      : item.thumbnailCount > 0
                        ? `${item.thumbnailCount} thumbnails`
                        : ""}
                  </span>
                  {item.stage === "ready" && (
                    <Link href={ROUTES.editDetail(item.edit.id)} className="text-xs font-medium text-accent hover:underline">
                      Review and approve
                    </Link>
                  )}
                  {item.edit.error && <p className="basis-full text-xs text-danger">{item.edit.error}</p>}
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
