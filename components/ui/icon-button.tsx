"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

import { Tooltip } from "radix-ui";

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  label: string;
  tone?: "default" | "danger";
  children: ReactNode;
}

const TONE_CLASSES = {
  default: "hover:bg-surface-hover hover:text-fg",
  danger: "hover:border-danger/30 hover:bg-danger-soft hover:text-danger",
};

export function IconButton({ label, tone = "default", className = "", children, ...props }: IconButtonProps) {
  return (
    <Tooltip.Provider delayDuration={300}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            type="button"
            aria-label={label}
            className={`inline-flex size-7 items-center justify-center rounded-md border border-line-strong bg-surface text-secondary shadow-xs outline-none transition-colors focus-visible:ring-3 focus-visible:ring-accent/25 disabled:pointer-events-none disabled:opacity-40 ${TONE_CLASSES[tone]} ${className}`}
            {...props}
          >
            {children}
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content sideOffset={6} className="z-50 rounded-md bg-fg px-2 py-1 text-xs text-surface shadow-float">
            {label}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
