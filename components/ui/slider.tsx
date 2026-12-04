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
        <SliderPrimitive.Track className="relative h-1 grow rounded-full bg-neutral-700">
          <SliderPrimitive.Range className="absolute h-full rounded-full bg-neutral-200" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-label={ariaLabel}
          className="block size-3.5 rounded-full bg-white shadow outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        />
      </SliderPrimitive.Root>
      <span className="w-10 shrink-0 text-right text-xs text-neutral-400 tabular-nums">{formatValue(current)}</span>
    </div>
  );
}
