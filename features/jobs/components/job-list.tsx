import { Badge } from "@/components/ui/badge";
import type { Job } from "@/lib/db-schema";
import { formatAgo } from "@/lib/format";

interface JobListProps {
  jobs: Job[];
}

export function JobList({ jobs }: JobListProps) {
  if (jobs.length === 0) return <p className="text-sm text-neutral-500">No jobs yet.</p>;

  return (
    <ul className="divide-y divide-neutral-800 text-sm">
      {jobs.map((job) => (
        <li key={job.id} className="flex items-center justify-between gap-3 py-2">
          <div className="min-w-0">
            <span className="font-mono text-xs text-neutral-300">{job.type}</span>
            <span className="ml-2 text-xs text-neutral-500">
              {formatAgo(job.createdAt)}
              {job.attempts > 1 && ` · attempt ${job.attempts}/${job.maxAttempts}`}
            </span>
            {job.lastError && job.status !== "done" && (
              <p className="truncate text-xs text-red-400">{job.lastError}</p>
            )}
          </div>
          <Badge status={job.status} />
        </li>
      ))}
    </ul>
  );
}
