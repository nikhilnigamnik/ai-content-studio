"use client";

import { Checkbox as RadixCheckbox, Label } from "radix-ui";

interface CheckboxProps {
  id: string;
  label: string;
  name?: string;
  isChecked?: boolean;
  defaultChecked?: boolean;
  isDisabled?: boolean;
  onCheckedChange?: (isChecked: boolean) => void;
}

export function Checkbox({ id, label, name, isChecked, defaultChecked, isDisabled, onCheckedChange }: CheckboxProps) {
  return (
    <div className="flex items-center gap-2">
      <RadixCheckbox.Root
        id={id}
        name={name}
        checked={isChecked}
        defaultChecked={defaultChecked}
        disabled={isDisabled}
        onCheckedChange={(state) => onCheckedChange?.(state === true)}
        className="flex size-4 shrink-0 items-center justify-center rounded border border-neutral-600 bg-neutral-900 data-[state=checked]:border-white data-[state=checked]:bg-white disabled:opacity-50"
      >
        <RadixCheckbox.Indicator className="size-2 rounded-sm bg-neutral-950" />
      </RadixCheckbox.Root>
      <Label.Root htmlFor={id} className="text-sm text-neutral-300">
        {label}
      </Label.Root>
    </div>
  );
}
