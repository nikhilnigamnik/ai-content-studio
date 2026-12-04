interface LoadingStateProps {
  label: string;
  rows?: number;
}

export function LoadingState({ label, rows = 3 }: LoadingStateProps) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="h-5 w-40 animate-pulse rounded-md bg-surface-hover" />
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} aria-hidden="true" className="h-20 animate-pulse rounded-xl bg-surface-hover" />
      ))}
    </div>
  );
}
