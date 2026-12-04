interface BadgeProps {
  status: string;
}

const STATUS_TONES: Record<string, string> = {
  ready: "bg-emerald-500/15 text-emerald-300",
  done: "bg-emerald-500/15 text-emerald-300",
  failed: "bg-red-500/15 text-red-300",
  queued: "bg-neutral-500/15 text-neutral-300",
};

const ACTIVE_TONE = "bg-amber-500/15 text-amber-300";

export function Badge({ status }: BadgeProps) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_TONES[status] ?? ACTIVE_TONE}`}>
      {status}
    </span>
  );
}
