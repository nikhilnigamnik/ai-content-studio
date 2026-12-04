import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

export const FIELD_CLASSES =
  "w-full rounded-lg border border-line-strong bg-field px-3 text-sm text-fg shadow-xs placeholder:text-muted/80 outline-none transition-[border-color,box-shadow] hover:border-idle focus:border-accent focus:ring-3 focus:ring-accent/15 disabled:bg-subtle disabled:opacity-60";

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`h-8 ${FIELD_CLASSES} ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`py-2 leading-relaxed ${FIELD_CLASSES} ${className}`} {...props} />;
}
