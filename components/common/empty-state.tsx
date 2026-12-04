import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-1 rounded-xl border border-dashed border-line-strong bg-subtle px-5 py-6">
      <p className="text-sm font-medium text-fg">{title}</p>
      {description && <p className="max-w-xl text-sm text-muted">{description}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
