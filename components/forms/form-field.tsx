import type { ReactNode } from "react";

import { Label } from "radix-ui";

interface FormFieldProps {
  label: string;
  htmlFor: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}

export function FormField({ label, htmlFor, hint, className = "", children }: FormFieldProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <Label.Root htmlFor={htmlFor} className="block text-xs font-medium text-neutral-400">
        {label}
      </Label.Root>
      {children}
      {hint && <p className="text-xs text-neutral-600">{hint}</p>}
    </div>
  );
}
