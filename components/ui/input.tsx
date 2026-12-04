import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

export const FIELD_CLASSES =
  "w-full rounded-md border border-line-strong bg-field px-3 text-sm text-fg placeholder:text-muted/70 outline-none transition-colors hover:border-white/20 focus:border-white/40 disabled:opacity-50";

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`h-8 ${FIELD_CLASSES} ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`py-2 leading-relaxed ${FIELD_CLASSES} ${className}`} {...props} />;
}
