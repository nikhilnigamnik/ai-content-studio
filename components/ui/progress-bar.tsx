interface ProgressBarProps {
  // 0 to 1
  value: number;
  label: string;
  className?: string;
}

// A native progress element, so the bar width needs no inline style
export function ProgressBar({ value, label, className = "" }: ProgressBarProps) {
  return (
    <progress
      value={Math.round(value * 100)}
      max={100}
      aria-label={label}
      className={`h-1.5 w-full appearance-none overflow-hidden rounded-full bg-subtle [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-subtle [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-accent [&::-webkit-progress-value]:transition-[width] ${className}`}
    />
  );
}
