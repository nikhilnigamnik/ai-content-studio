import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}

const VARIANT_CLASSES = {
  primary: "bg-fg text-canvas hover:bg-white",
  secondary: "border border-line-strong bg-surface text-fg hover:bg-surface-hover",
  ghost: "text-secondary hover:bg-surface-hover hover:text-fg",
  danger: "border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20",
};

// Also used for links that look like buttons
export function buttonClasses(variant: keyof typeof VARIANT_CLASSES = "primary"): string {
  return `inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:pointer-events-none disabled:opacity-50 ${VARIANT_CLASSES[variant]}`;
}

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  return <button className={`${buttonClasses(variant)} ${className}`} {...props} />;
}
