import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { JOB_LABELS } from "@/config/jobs";
import type { Job } from "@/lib/db-schema";
import { formatAgo } from "@/lib/format";

// Older rows can hold job types that no longer exist
function jobLabel(type: string): string {
  const labels: Partial<Record<string, string>> = JOB_LABELS;
  return labels[type] ?? type;
}

interface JobListProps {
  jobs: Job[];
}

export function JobList({ jobs }: JobListProps) {
  if (jobs.length === 0) return <EmptyState title="No jobs yet" />;

  return (
    <ul className="divide-y divide-line text-sm">
      {jobs.map((job) => (
        <li key={job.id} className="flex items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm text-fg">{jobLabel(job.type)}</p>
            <p className="text-xs text-muted">
              {formatAgo(job.createdAt)}
              {job.attempts > 1 && ` · attempt ${job.attempts}/${job.maxAttempts}`}
            </p>
            {job.status === "running" && job.progress !== null && (
              <div className="mt-1.5 flex items-center gap-2">
                <ProgressBar value={job.progress} label={`${jobLabel(job.type)} progress`} className="w-32" />
                <span className="text-xs tabular-nums text-muted">{Math.round(job.progress * 100)}%</span>
              </div>
            )}
            {job.lastError && job.status !== "done" && (
              <p className="truncate text-xs text-danger">{job.lastError}</p>
            )}
          </div>
          <Badge status={job.status} />
        </li>
      ))}
    </ul>
  );
}
