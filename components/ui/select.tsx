"use client";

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
  return (
    <SelectPrimitive.Root name={name} value={value} defaultValue={defaultValue} disabled={isDisabled} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={`inline-flex h-8 min-w-0 items-center justify-between gap-2 rounded-md border border-neutral-700 bg-neutral-900 px-2.5 text-sm text-neutral-100 outline-none hover:border-neutral-600 focus-visible:ring-2 focus-visible:ring-neutral-500 data-disabled:cursor-not-allowed data-disabled:opacity-50 ${className}`}
      >
        <span className="truncate whitespace-nowrap">
          <SelectPrimitive.Value />
        </span>
        <SelectPrimitive.Icon className="shrink-0 text-neutral-500">
          <ChevronIcon />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className="z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden rounded-md border border-neutral-700 bg-neutral-900 shadow-xl"
        >
          <SelectPrimitive.Viewport className="p-1">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                className="relative flex cursor-default items-center rounded py-1.5 pr-3 pl-7 text-sm text-neutral-200 outline-none select-none data-highlighted:bg-neutral-800 data-[state=checked]:text-white"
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
