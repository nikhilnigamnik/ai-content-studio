"use client";

import { CheckIcon } from "@radix-ui/react-icons";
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
        className="flex size-4 shrink-0 items-center justify-center rounded border border-line-strong bg-surface shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-accent/25 data-[state=checked]:border-accent data-[state=checked]:bg-accent disabled:opacity-50"
      >
        <RadixCheckbox.Indicator className="text-accent-fg">
          <CheckIcon className="size-3.5" />
        </RadixCheckbox.Indicator>
      </RadixCheckbox.Root>
      <Label.Root htmlFor={id} className="text-sm text-secondary">
        {label}
      </Label.Root>
    </div>
  );
}
