import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}

const VARIANT_CLASSES = {
  primary: "bg-accent text-accent-fg shadow-xs hover:bg-accent-hover",
  secondary: "border border-line-strong bg-surface text-fg shadow-xs hover:bg-surface-hover",
  ghost: "text-secondary hover:bg-surface-hover hover:text-fg",
  danger: "border border-danger/25 bg-surface text-danger shadow-xs hover:bg-danger-soft",
};

// Also used for links that look like buttons
export function buttonClasses(variant: keyof typeof VARIANT_CLASSES = "primary"): string {
  return `inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-accent/25 disabled:pointer-events-none disabled:opacity-50 ${VARIANT_CLASSES[variant]}`;
}

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  return <button className={`${buttonClasses(variant)} ${className}`} {...props} />;
}
