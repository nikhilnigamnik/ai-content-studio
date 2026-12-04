"use client";

import { useState } from "react";

import { Select as SelectPrimitive } from "radix-ui";

import type { SelectOption } from "@/types/common";

interface SelectProps {
  options: SelectOption[];
  ariaLabel: string;
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  isDisabled?: boolean;
  className?: string;
  onValueChange?: (value: string) => void;
}

function ChevronIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M3 4.5 6 7.5l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Select({ options, ariaLabel, id, name, value, defaultValue, isDisabled, className = "", onValueChange }: SelectProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const current = value ?? uncontrolledValue;
  // Rendered by us rather than Radix, which only fills the label in after hydration
  const currentLabel = options.find((option) => option.value === current)?.label ?? "Choose";

  return (
    <SelectPrimitive.Root
      name={name}
      value={current}
      disabled={isDisabled}
      onValueChange={(next) => {
        setUncontrolledValue(next);
        onValueChange?.(next);
      }}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={`inline-flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-line-strong bg-field px-3 text-sm text-fg outline-none transition-colors hover:border-white/20 focus-visible:border-white/40 data-disabled:cursor-not-allowed data-disabled:opacity-50 ${className}`}
      >
        <span className="truncate whitespace-nowrap">
          <SelectPrimitive.Value>{currentLabel}</SelectPrimitive.Value>
        </span>
        <SelectPrimitive.Icon className="shrink-0 text-muted">
          <ChevronIcon />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className="z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden rounded-md border border-line-strong bg-surface shadow-xl shadow-black/40"
        >
          <SelectPrimitive.Viewport className="p-1">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                className="relative flex cursor-default items-center rounded py-1.5 pr-3 pl-7 text-sm text-secondary outline-none select-none data-highlighted:bg-surface-hover data-highlighted:text-fg data-[state=checked]:text-fg"
              >
                <SelectPrimitive.ItemIndicator className="absolute left-2 text-xs">✓</SelectPrimitive.ItemIndicator>
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
