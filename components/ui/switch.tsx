"use client";

import { Label, Switch as SwitchPrimitive } from "radix-ui";

interface SwitchProps {
  id: string;
  label: string;
  name?: string;
  hint?: string;
  defaultChecked?: boolean;
  isDisabled?: boolean;
}

export function Switch({ id, label, name, hint, defaultChecked, isDisabled }: SwitchProps) {
  return (
    <div className="flex items-start gap-3">
      <SwitchPrimitive.Root
        id={id}
        name={name}
        defaultChecked={defaultChecked}
        disabled={isDisabled}
        className="relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-line-strong shadow-inner outline-none transition-colors focus-visible:ring-3 focus-visible:ring-accent/25 data-[state=checked]:bg-accent disabled:opacity-50"
      >
        <SwitchPrimitive.Thumb className="block size-4 translate-x-0.5 rounded-full bg-surface shadow-card transition-transform data-[state=checked]:translate-x-[18px]" />
      </SwitchPrimitive.Root>
      <div className="space-y-0.5">
        <Label.Root htmlFor={id} className="block text-sm text-fg">
          {label}
        </Label.Root>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
}
