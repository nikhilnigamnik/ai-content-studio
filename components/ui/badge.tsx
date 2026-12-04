interface BadgeProps {
  status: string;
}

type Tone = "success" | "danger" | "idle" | "working";

const STATUS_TONES: Record<string, Tone> = {
  ready: "success",
  done: "success",
  published: "success",
  active: "success",
  delivered: "success",
  read: "success",
  failed: "danger",
  draft: "idle",
  queued: "idle",
  paused: "idle",
  skipped: "idle",
  completed: "idle",
  "opted in": "success",
  "opted out": "danger",
  "no consent": "idle",
};

const TONE_CLASSES: Record<Tone, { pill: string; dot: string }> = {
  success: { pill: "bg-success-soft text-success", dot: "bg-success" },
  danger: { pill: "bg-danger-soft text-danger", dot: "bg-danger" },
  idle: { pill: "bg-surface-hover text-secondary", dot: "bg-idle" },
  working: { pill: "bg-warning-soft text-warning", dot: "bg-warning" },
};

export function Badge({ status }: BadgeProps) {
  const tone = TONE_CLASSES[STATUS_TONES[status] ?? "working"];
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${tone.pill}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${tone.dot}`} />
      {label}
    </span>
  );
}
