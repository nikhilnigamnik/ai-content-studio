interface BadgeProps {
  status: string;
}

const STATUS_DOTS: Record<string, string> = {
  ready: "bg-emerald-400",
  done: "bg-emerald-400",
  published: "bg-emerald-400",
  active: "bg-emerald-400",
  delivered: "bg-emerald-400",
  read: "bg-emerald-400",
  failed: "bg-red-400",
  draft: "bg-neutral-500",
  queued: "bg-neutral-500",
  paused: "bg-neutral-500",
  skipped: "bg-neutral-500",
  completed: "bg-neutral-500",
};

const ACTIVE_DOT = "bg-amber-400";

export function Badge({ status }: BadgeProps) {
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-xs text-secondary">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${STATUS_DOTS[status] ?? ACTIVE_DOT}`} />
      {label}
    </span>
  );
}
