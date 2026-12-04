"use client";

import { useState } from "react";

import { Slider as SliderPrimitive } from "radix-ui";

interface SliderProps {
  min: number;
  max: number;
  step: number;
  ariaLabel: string;
  name?: string;
  value?: number;
  defaultValue?: number;
  isDisabled?: boolean;
  className?: string;
  formatValue?: (value: number) => string;
  onValueChange?: (value: number) => void;
}

export function Slider({
  min,
  max,
  step,
  ariaLabel,
  name,
  value,
  defaultValue,
  isDisabled,
  className = "",
  formatValue = String,
  onValueChange,
}: SliderProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue ?? min);
  const current = value ?? uncontrolledValue;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <SliderPrimitive.Root
        name={name}
        min={min}
        max={max}
        step={step}
        value={[current]}
        disabled={isDisabled}
        onValueChange={([next]) => {
          setUncontrolledValue(next);
          onValueChange?.(next);
        }}
        className="relative flex h-5 w-full touch-none items-center select-none data-disabled:opacity-50"
      >
        <SliderPrimitive.Track className="relative h-1 grow rounded-full bg-line-strong">
          <SliderPrimitive.Range className="absolute h-full rounded-full bg-accent" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-label={ariaLabel}
          className="block size-4 rounded-full border border-line-strong bg-surface shadow-card outline-none focus-visible:ring-3 focus-visible:ring-accent/25"
        />
      </SliderPrimitive.Root>
      <span className="min-w-10 shrink-0 text-right text-xs text-secondary tabular-nums">{formatValue(current)}</span>
    </div>
  );
}
